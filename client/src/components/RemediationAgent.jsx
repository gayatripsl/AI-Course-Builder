import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Bot, Sparkles, Youtube, CheckCircle2, RotateCcw } from "lucide-react";
import api from "../lib/api";

const MAX_LOOPS = 3;

// A single wrong-question record the agent needs from the parent quiz:
// { question, options, correctIndex, userAnswerIndex, explanation }

export default function RemediationAgent({
  topic,
  language,
  videoLanguage,
  initialWrongQuestions,
  onClose,
}) {
  const { t } = useTranslation();

  const [phase, setPhase] = useState("loading"); // loading | trace | ready | submitted | mastered | stuck | error
  const [steps, setSteps] = useState([]);
  const [visibleStepCount, setVisibleStepCount] = useState(0);
  const [concept, setConcept] = useState(null);
  const [conceptReason, setConceptReason] = useState(null);
  const [video, setVideo] = useState(null);
  const [followUpQuestions, setFollowUpQuestions] = useState([]);
  const [followUpAnswers, setFollowUpAnswers] = useState({});
  const [followUpSubmitted, setFollowUpSubmitted] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const [priorConcepts, setPriorConcepts] = useState([]);
  const [error, setError] = useState(null);
  const revealTimer = useRef(null);

  const runAgent = (wrongQuestions, priorConceptsSoFar) => {
    setPhase("loading");
    setSteps([]);
    setVisibleStepCount(0);
    setFollowUpAnswers({});
    setFollowUpSubmitted(false);
    setError(null);

    api
      .post("/api/agent/remediate", {
        topic,
        language,
        videoLanguage: videoLanguage || language,
        wrongQuestions,
        priorConcepts: priorConceptsSoFar,
      })
      .then((res) => {
        const data = res.data;
        setSteps(data.steps || []);
        setConcept(data.concept);
        setConceptReason(data.conceptReason);
        setVideo(data.video);
        setFollowUpQuestions(data.followUpQuiz || []);
        setPhase("trace");
      })
      .catch(() => {
        setError(t("errorFetching"));
        setPhase("error");
      });
  };

  // Kick off the first loop as soon as the component mounts.
  useEffect(() => {
    runAgent(initialWrongQuestions, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reveal trace steps one at a time so the agent's reasoning is visible,
  // rather than dumping the whole trace on screen at once.
  useEffect(() => {
    if (phase !== "trace") return;
    if (visibleStepCount >= steps.length) {
      revealTimer.current = setTimeout(() => setPhase("ready"), 300);
      return () => clearTimeout(revealTimer.current);
    }
    revealTimer.current = setTimeout(() => {
      setVisibleStepCount((c) => c + 1);
    }, 550);
    return () => clearTimeout(revealTimer.current);
  }, [phase, visibleStepCount, steps.length]);

  const selectFollowUpAnswer = (qIndex, optIndex) => {
    if (followUpSubmitted) return;
    setFollowUpAnswers((prev) => ({ ...prev, [qIndex]: optIndex }));
  };

  const followUpScore = followUpQuestions.reduce(
    (acc, q, i) => (followUpAnswers[i] === q.correctIndex ? acc + 1 : acc),
    0
  );

  const submitFollowUp = async () => {
    setFollowUpSubmitted(true);
    try {
      const res = await api.post("/api/agent/submit-followup", {
        topic,
        concept,
        correctCount: followUpScore,
        totalQuestions: followUpQuestions.length,
      });

      if (res.data.mastered) {
        setPhase("mastered");
        return;
      }

      const nextPriorConcepts = [...priorConcepts, concept];
      setPriorConcepts(nextPriorConcepts);

      if (attempt >= MAX_LOOPS) {
        setPhase("stuck");
        return;
      }

      // Loop again: build the "wrong questions" list from THIS follow-up quiz
      // and let the agent diagnose the next weak spot.
      const stillWrong = followUpQuestions
        .map((q, i) => ({
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          userAnswerIndex: followUpAnswers[i],
          explanation: q.explanation,
        }))
        .filter((q, i) => followUpAnswers[i] !== followUpQuestions[i].correctIndex);

      if (stillWrong.length === 0) {
        // Shouldn't happen since mastered would've been true, but guard anyway.
        setPhase("mastered");
        return;
      }

      setAttempt((a) => a + 1);
      runAgent(stillWrong, nextPriorConcepts);
    } catch {
      setError(t("errorFetching"));
      setPhase("error");
    }
  };

  return (
    <div className="agent-panel">
      <div className="agent-header">
        <Bot size={18} />
        <span>{t("agent.suggestionTitle")}</span>
        {attempt > 1 && (
          <span className="agent-attempt-badge">
            {t("agent.attempt")} {attempt}
          </span>
        )}
        <button className="agent-close" onClick={onClose} type="button">
          {t("agent.close")}
        </button>
      </div>

      {(phase === "loading" || phase === "trace") && (
        <div className="agent-trace">
          {phase === "loading" && (
            <div className="agent-trace-step pulsing">
              <Sparkles size={14} /> {t("agent.analyzing")}
            </div>
          )}
          {steps.slice(0, visibleStepCount).map((s, i) => (
            <div className="agent-trace-step" key={i}>
              <Sparkles size={14} /> {s}
            </div>
          ))}
        </div>
      )}

      {error && <p className="state-message">{error}</p>}

      {(phase === "ready" || phase === "mastered" || phase === "stuck") && concept && (
        <div className="agent-diagnosis">
          <div className="agent-concept-badge">
            {t("agent.diagnosisLabel")}: <strong>{concept}</strong>
          </div>
          {conceptReason && <p className="agent-concept-reason">{conceptReason}</p>}
        </div>
      )}

      {(phase === "ready" || phase === "stuck") && video && (
        <div className="agent-video-card">
          <p className="agent-section-label">
            <Youtube size={14} /> {t("agent.recommendedVideo")}
          </p>
          <a href={video.url} target="_blank" rel="noreferrer" className="agent-video-link">
            <img src={video.thumbnail} alt={video.title} />
            <div>
              <div className="agent-video-title">{video.title}</div>
              <div className="agent-video-channel">{video.channelTitle}</div>
            </div>
          </a>
        </div>
      )}

      {phase === "ready" && followUpQuestions.length > 0 && (
        <div className="agent-followup">
          <p className="agent-section-label">{t("agent.checkupQuizTitle")}</p>
          {followUpQuestions.map((q, qIndex) => (
            <div className="quiz-question" key={qIndex}>
              <p className="q-text">
                {qIndex + 1}. {q.question}
              </p>
              <div className="quiz-options">
                {q.options.map((option, optIndex) => {
                  let className = "quiz-option";
                  if (followUpSubmitted) {
                    if (optIndex === q.correctIndex) className += " correct";
                    else if (followUpAnswers[qIndex] === optIndex) className += " incorrect";
                  } else if (followUpAnswers[qIndex] === optIndex) {
                    className += " selected";
                  }
                  return (
                    <button
                      key={optIndex}
                      type="button"
                      className={className}
                      onClick={() => selectFollowUpAnswer(qIndex, optIndex)}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              {followUpSubmitted && (
                <p className="quiz-explanation">
                  {followUpAnswers[qIndex] === q.correctIndex ? t("correct") : t("incorrect")}{" "}
                  {q.explanation}
                </p>
              )}
            </div>
          ))}

          {!followUpSubmitted && (
            <button className="quiz-submit" onClick={submitFollowUp} type="button">
              {t("agent.submitCheckup")}
            </button>
          )}
        </div>
      )}

      {phase === "mastered" && (
        <div className="agent-result mastered">
          <CheckCircle2 size={20} />
          <div>
            <div className="agent-result-title">{t("agent.masteredTitle")}</div>
            <div className="agent-result-body">{t("agent.masteredBody")}</div>
          </div>
        </div>
      )}

      {phase === "stuck" && (
        <div className="agent-result stuck">
          <RotateCcw size={20} />
          <div>
            <div className="agent-result-title">{t("agent.stuckTitle")}</div>
            <div className="agent-result-body">{t("agent.stuckBody")}</div>
          </div>
        </div>
      )}
    </div>
  );
}
