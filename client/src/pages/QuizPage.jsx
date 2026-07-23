import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Award, Bot, Clock } from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import RemediationAgent from "../components/RemediationAgent";

const SECONDS_PER_QUESTION = { easy: 30, medium: 40, hard: 50 };
const QUESTION_COUNT_OPTIONS = [5, 10, 15];
const DIFFICULTY_OPTIONS = ["easy", "medium", "hard"];
const QUIZ_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "te", label: "Telugu" },
  { code: "es", label: "Spanish" },
];

export default function QuizPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const topic = searchParams.get("topic") || "";
  const videoLanguage = searchParams.get("language") || "en"; // from the video search, used only for the agent's video recommendations
  const { user, refreshUserStats } = useAuth();

  // phase: setup -> loading -> active -> submitted (or 'error' at any point during fetch)
  const [phase, setPhase] = useState("setup");
  const [difficulty, setDifficulty] = useState("medium");
  const [numQuestions, setNumQuestions] = useState(5);
  const [quizLanguage, setQuizLanguage] = useState("en"); // independent of videoLanguage

  const [questions, setQuestions] = useState(null);
  const [answers, setAnswers] = useState({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [certificateEarned, setCertificateEarned] = useState(false);
  const [pointsEarned, setPointsEarned] = useState(0);
  const [showAgent, setShowAgent] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState(0);
  const timerRef = useRef(null);
  const autoSubmitRef = useRef(false);
  const submitQuizRef = useRef(() => {});

  // Reset everything whenever the topic/language in the URL changes.
  useEffect(() => {
    setPhase("setup");
    setQuestions(null);
    setAnswers({});
    setAttemptedSubmit(false);
    setShowAgent(false);
    setError(null);
  }, [topic, videoLanguage]);

  const fetchQuiz = () => {
    setPhase("loading");
    setError(null);
    setAnswers({});
    setAttemptedSubmit(false);
    setShowAgent(false);
    autoSubmitRef.current = false;

    api
      .post("/api/quiz", { topic, language: quizLanguage, numQuestions, difficulty })
      .then((res) => {
        const fetchedQuestions = res.data.questions;
        if (!Array.isArray(fetchedQuestions) || fetchedQuestions.length === 0) {
          throw new Error("empty quiz");
        }
        setQuestions(fetchedQuestions);
        setSecondsLeft(fetchedQuestions.length * SECONDS_PER_QUESTION[difficulty]);
        setPhase("active");
      })
      .catch(() => {
        setError(t("errorFetching"));
        setPhase("error");
      });
  };

  const selectAnswer = (qIndex, optionIndex) => {
    if (phase !== "active") return;
    setAnswers((prev) => ({ ...prev, [qIndex]: optionIndex }));
  };

  const score = questions
    ? questions.reduce(
        (acc, q, i) => (answers[i] === q.correctIndex ? acc + 1 : acc),
        0
      )
    : 0;

  const answeredCount = questions
    ? questions.filter((_, i) => answers[i] !== undefined).length
    : 0;
  const allAnswered = questions ? answeredCount === questions.length : false;

  // Built once the quiz is submitted: exactly the questions the agent needs
  // to diagnose weak concepts from.
  const wrongQuestions = questions
    ? questions
        .map((q, i) => ({
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          userAnswerIndex: answers[i],
          explanation: q.explanation,
        }))
        .filter((_, i) => answers[i] !== questions[i].correctIndex)
    : [];

  const submitQuiz = async () => {
    if (isSubmitting || phase !== "active") return;
    setIsSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

    setPhase("submitted");

    if (!user) {
      setIsSubmitting(false);
      return; // guests can still take quizzes, just nothing is saved
    }

    try {
      const res = await api.post("/api/progress/submit-quiz", {
        topic,
        correctCount: score,
        totalQuestions: questions.length,
      });
      setPointsEarned(score * 10);
      setCertificateEarned(res.data.certificateEarned);
      refreshUserStats({ points: res.data.points, streakCount: res.data.streakCount });
    } catch {
      // Non-fatal: quiz result just won't be saved this time
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitClick = () => {
    if (!allAnswered) {
      setAttemptedSubmit(true);
      return;
    }
    submitQuiz();
  };

  useEffect(() => {
    submitQuizRef.current = submitQuiz;
  });

  // Countdown timer: ticks every second while the quiz is active, and
  // force-submits (even with unanswered questions) when it hits zero.
  // Calls submitQuizRef.current() (not submitQuiz directly) so it always
  // uses the latest answers/state, not whatever was current when the
  // interval was created.
  useEffect(() => {
    if (phase !== "active") return;

    timerRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timerRef.current);
          if (!autoSubmitRef.current) {
            autoSubmitRef.current = true;
            submitQuizRef.current();
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [phase]);

  const formatTime = (totalSeconds) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const startNewQuiz = () => {
    setPhase("setup");
    setQuestions(null);
  };

  if (!topic) return <p className="state-message">{t("startSearching")}</p>;

  return (
    <div className="quiz-panel">
      <h2>
        {t("quizTitle")}: {topic}
      </h2>

      {!user && phase !== "setup" && (
        <div className="quiz-guest-notice">{t("quiz.guestNotice")}</div>
      )}

      {phase === "setup" && (
        <div className="quiz-setup">
          <div className="quiz-setup-group">
            <p className="quiz-setup-label">{t("quiz.difficultyLabel")}</p>
            <div className="quiz-setup-options">
              {DIFFICULTY_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`quiz-setup-chip${difficulty === d ? " active" : ""}`}
                  onClick={() => setDifficulty(d)}
                >
                  {t(`quiz.${d}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="quiz-setup-group">
            <p className="quiz-setup-label">{t("quiz.numQuestionsLabel")}</p>
            <div className="quiz-setup-options">
              {QUESTION_COUNT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`quiz-setup-chip${numQuestions === n ? " active" : ""}`}
                  onClick={() => setNumQuestions(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="quiz-setup-group">
            <p className="quiz-setup-label">{t("quiz.quizLanguageLabel")}</p>
            <div className="quiz-setup-options">
              {QUIZ_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`quiz-setup-chip${quizLanguage === lang.code ? " active" : ""}`}
                  onClick={() => setQuizLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <button className="quiz-submit" type="button" onClick={fetchQuiz}>
            {t("quiz.startQuiz")}
          </button>
        </div>
      )}

      {phase === "loading" && <p className="state-message">{t("loadingQuiz")}</p>}

      {phase === "error" && (
        <div className="quiz-error-block">
          <p className="state-message">{error}</p>
          <button className="quiz-submit ghost" type="button" onClick={fetchQuiz}>
            {t("quiz.retry")}
          </button>
        </div>
      )}

      {questions && (phase === "active" || phase === "submitted") && (
        <>
          {phase === "active" && (
            <div className="quiz-status-bar">
              <div className="quiz-progress">
                <div className="quiz-progress-track">
                  <div
                    className="quiz-progress-fill"
                    style={{ width: `${(answeredCount / questions.length) * 100}%` }}
                  />
                </div>
                <span className="quiz-progress-label">
                  {answeredCount}/{questions.length} {t("quiz.answered")}
                </span>
              </div>
              <div className={`quiz-timer${secondsLeft <= 10 ? " low" : ""}`}>
                <Clock size={14} />
                {formatTime(secondsLeft)}
              </div>
            </div>
          )}

          {questions.map((q, qIndex) => {
            const isUnanswered = attemptedSubmit && answers[qIndex] === undefined;
            return (
              <div
                className={`quiz-question${isUnanswered ? " unanswered" : ""}`}
                key={qIndex}
              >
                <p className="q-text">
                  {qIndex + 1}. {q.question}
                </p>
                <div className="quiz-options">
                  {q.options.map((option, optIndex) => {
                    let className = "quiz-option";
                    if (phase === "submitted") {
                      if (optIndex === q.correctIndex) className += " correct";
                      else if (answers[qIndex] === optIndex) className += " incorrect";
                    } else if (answers[qIndex] === optIndex) {
                      className += " selected";
                    }
                    return (
                      <button
                        key={optIndex}
                        type="button"
                        className={className}
                        onClick={() => selectAnswer(qIndex, optIndex)}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {phase === "submitted" && (
                  <p className="quiz-explanation">
                    {answers[qIndex] === q.correctIndex ? t("correct") : t("incorrect")}{" "}
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}

          {phase === "active" && (
            <>
              {attemptedSubmit && !allAnswered && (
                <p className="quiz-warning">{t("quiz.answerAllWarning")}</p>
              )}
              <button
                className="quiz-submit"
                type="button"
                onClick={handleSubmitClick}
                disabled={isSubmitting}
              >
                {isSubmitting ? t("quiz.submitting") : t("submitAnswers")}
              </button>
            </>
          )}

          {phase === "submitted" && (
            <div className="quiz-score">
              <div>{t("yourScore")}</div>
              <div className="score-number">
                {score} / {questions.length}
              </div>
              {user && (
                <p className="points-earned">
                  +{pointsEarned} {t("quiz.pointsEarned")}
                </p>
              )}
              {certificateEarned && (
                <div className="certificate-unlocked">
                  <Award size={18} /> {t("quiz.certificateUnlocked")}
                </div>
              )}
            </div>
          )}

          {phase === "submitted" && wrongQuestions.length > 0 && !showAgent && (
            <div className="agent-suggestion">
              <Bot size={20} />
              <div className="agent-suggestion-text">
                <div className="agent-suggestion-title">{t("agent.suggestionTitle")}</div>
                <div className="agent-suggestion-body">{t("agent.suggestionBody")}</div>
              </div>
              <button
                className="quiz-submit small"
                type="button"
                onClick={() => setShowAgent(true)}
              >
                {t("agent.helpMeImprove")}
              </button>
            </div>
          )}

          {phase === "submitted" && wrongQuestions.length === 0 && (
            <p className="agent-perfect-score">{t("agent.perfectScore")}</p>
          )}

          {showAgent && (
            <RemediationAgent
              key={topic}
              topic={topic}
              language={quizLanguage}
              videoLanguage={videoLanguage}
              initialWrongQuestions={wrongQuestions}
              onClose={() => setShowAgent(false)}
            />
          )}
        </>
      )}

      <div className="quiz-footer-actions">
        {phase === "submitted" && (
          <button className="quiz-submit ghost" type="button" onClick={startNewQuiz}>
            {t("quiz.newQuiz")}
          </button>
        )}
        <button
          className="quiz-submit ghost"
          type="button"
          onClick={() => navigate(`/search?query=${encodeURIComponent(topic)}`)}
        >
          {t("backToResults")}
        </button>
      </div>
    </div>
  );
}
