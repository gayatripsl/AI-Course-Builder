import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Award } from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";

export default function QuizPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const topic = searchParams.get("topic") || "";
  const language = searchParams.get("language") || "en";
  const { user, refreshUserStats } = useAuth();

  const [questions, setQuestions] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [certificateEarned, setCertificateEarned] = useState(false);
  const [pointsEarned, setPointsEarned] = useState(0);

  useEffect(() => {
    if (!topic) return;
    setLoading(true);
    setError(null);
    setSubmitted(false);
    setAnswers({});

    api
      .post("/api/quiz", { topic, language, numQuestions: 5 })
      .then((res) => setQuestions(res.data.questions))
      .catch(() => setError(t("errorFetching")))
      .finally(() => setLoading(false));
  }, [topic, language]);

  const selectAnswer = (qIndex, optionIndex) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qIndex]: optionIndex }));
  };

  const score = questions
    ? questions.reduce(
        (acc, q, i) => (answers[i] === q.correctIndex ? acc + 1 : acc),
        0
      )
    : 0;

  const handleSubmit = async () => {
    setSubmitted(true);
    if (!user) return; // guests can still take quizzes, just nothing is saved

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
    }
  };

  if (!topic) return <p className="state-message">{t("startSearching")}</p>;
  if (loading) return <p className="state-message">{t("loadingQuiz")}</p>;
  if (error) return <p className="state-message">{error}</p>;

  return (
    <div className="quiz-panel">
      <h2>
        {t("quizTitle")}: {topic}
      </h2>

      {!user && (
        <div className="quiz-guest-notice">{t("quiz.guestNotice")}</div>
      )}

      {questions.map((q, qIndex) => (
        <div className="quiz-question" key={qIndex}>
          <p className="q-text">
            {qIndex + 1}. {q.question}
          </p>
          <div className="quiz-options">
            {q.options.map((option, optIndex) => {
              let className = "quiz-option";
              if (submitted) {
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
          {submitted && (
            <p className="quiz-explanation">
              {answers[qIndex] === q.correctIndex ? t("correct") : t("incorrect")}{" "}
              {q.explanation}
            </p>
          )}
        </div>
      ))}

      {!submitted ? (
        <button className="quiz-submit" onClick={handleSubmit}>
          {t("submitAnswers")}
        </button>
      ) : (
        <div className="quiz-score">
          <div>{t("yourScore")}</div>
          <div className="score-number">
            {score} / {questions.length}
          </div>
          {user && (
            <p className="points-earned">+{pointsEarned} {t("quiz.pointsEarned")}</p>
          )}
          {certificateEarned && (
            <div className="certificate-unlocked">
              <Award size={18} /> {t("quiz.certificateUnlocked")}
            </div>
          )}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <button
          className="quiz-submit ghost"
          onClick={() => navigate(`/search?query=${encodeURIComponent(topic)}`)}
        >
          {t("backToResults")}
        </button>
      </div>
    </div>
  );
}
