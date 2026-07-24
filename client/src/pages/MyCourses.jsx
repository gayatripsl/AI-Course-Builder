import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Award, BookOpen } from "lucide-react";
import api from "../lib/api";

const ROW_COLORS = ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6"];

export default function MyCourses() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/api/progress")
      .then((res) => setCourses(res.data.courses))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="state-message">{t("loadingVideos")}</p>;
  if (courses.length === 0) {
    return <p className="state-message">{t("myCourses.empty")}</p>;
  }

  return (
    <div>
      <h2 className="page-title fade-in">{t("nav.myCourses")}</h2>
      <div className="course-list">
        {courses.map((c, i) => {
          const color = ROW_COLORS[i % ROW_COLORS.length];
          return (
            <div className={`course-row hover-lift fade-in-${(i % 3) + 1}`} key={c._id}>
              <span
                className="course-row-icon"
                style={{ background: `var(--${color}-soft)`, color: `var(--${color})` }}
              >
                <BookOpen size={18} />
              </span>
              <div className="course-row-main">
                <div className="course-row-title">
                  {c.displayTopic}
                  {c.certificateEarned && <Award size={15} className="inline-award" />}
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${c.bestScorePercent}%` }}
                  />
                </div>
                <div className="course-row-meta">
                  {t("myCourses.bestScore")}: {c.bestScorePercent}% ·{" "}
                  {t("myCourses.attempts")}: {c.quizzesTaken}
                </div>
              </div>
              <button
                className="quiz-submit small"
                onClick={() =>
                  navigate(`/quiz?topic=${encodeURIComponent(c.displayTopic)}`)
                }
              >
                {t("myCourses.retakeQuiz")}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
