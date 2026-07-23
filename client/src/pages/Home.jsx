import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Search, ArrowRight, Flame } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";

const POPULAR_TOPICS = [
  "Python", "C Programming", "Data Science", "Machine Learning", "Web Development", "Java",
];

export default function Home() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    if (!user) return;
    api
      .get("/api/progress")
      .then((res) => setCourses(res.data.courses.slice(0, 3)))
      .catch(() => {});
  }, [user]);

  const goToSearch = (term) => {
    if (term.trim()) navigate(`/search?query=${encodeURIComponent(term.trim())}`);
  };

  return (
    <div>
      <section className="hero-card">
        <div className="hero-text">
          <h1>
            {t("hero.titleLine1")} <br />
            <span className="hero-accent">{t("hero.titleLine2")}</span>
          </h1>
          <p>{t("tagline")}</p>
          <form
            className="hero-search"
            onSubmit={(e) => {
              e.preventDefault();
              goToSearch(query);
            }}
          >
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
            />
            <button type="submit">{t("searchButton")}</button>
          </form>
        </div>
      </section>

      <div className="topic-chip-row">
        {POPULAR_TOPICS.map((topic) => (
          <button key={topic} className="topic-chip" onClick={() => goToSearch(topic)}>
            {topic}
          </button>
        ))}
      </div>

      {user && courses.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <h2>{t("home.continueLearning")}</h2>
          </div>
          <div className="continue-list">
            {courses.map((c) => (
              <button
                key={c._id}
                className="continue-item"
                onClick={() => goToSearch(c.displayTopic)}
              >
                <div>
                  <div className="continue-title">{c.displayTopic}</div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${c.bestScorePercent}%` }}
                    />
                  </div>
                </div>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        </section>
      )}

      {user && (
        <section className="panel streak-panel">
          <div className="streak-icon">
            <Flame size={22} />
          </div>
          <div>
            <strong>{t("home.streakTitle", { count: user.streakCount || 0 })}</strong>
            <p>{t("home.streakSubtitle")}</p>
          </div>
        </section>
      )}
    </div>
  );
}
