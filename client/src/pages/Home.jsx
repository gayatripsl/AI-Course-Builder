import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Search, ArrowRight, Flame, Star, Award } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";
import Mascot from "../components/Mascot";

const POPULAR_TOPICS = [
  "Python", "C Programming", "Data Science", "Machine Learning", "Web Development", "Java",
];

export default function Home() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [courses, setCourses] = useState([]);
  const [certCount, setCertCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    api
      .get("/api/progress")
      .then((res) => {
        setCourses(res.data.courses.slice(0, 3));
        setCertCount(res.data.courses.filter((c) => c.certificateEarned).length);
      })
      .catch(() => {});
  }, [user]);

  const goToSearch = (term) => {
    if (term.trim()) navigate(`/search?query=${encodeURIComponent(term.trim())}`);
  };

  return (
    <div>
      <section className="hero-card">
        <div className="hero-decor" style={{ width: 60, height: 60, top: 10, right: 170 }} />
        <div className="hero-decor" style={{ width: 16, height: 16, bottom: 18, right: 220, animationDelay: "1s" }} />
        <div className="hero-decor" style={{ width: 28, height: 28, top: 50, right: 40, animationDelay: "0.5s" }} />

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

        <div className="hero-mascot-wrap">
          <Mascot />
        </div>
      </section>

      <div className="topic-chip-row">
        {POPULAR_TOPICS.map((topic) => (
          <button key={topic} className="topic-chip" onClick={() => goToSearch(topic)}>
            {topic}
          </button>
        ))}
      </div>

      {user && (
        <div className="stat-cards playful">
          <div className="stat-card playful streak">
            <span className="streak-flame"><Flame size={20} color="#e8850a" /></span>
            <div>
              <div className="stat-number">{user.streakCount || 0}</div>
              <div className="stat-label">{t("progressPage.dayStreak")}</div>
            </div>
          </div>
          <div className="stat-card playful points">
            <Star size={20} color="#17803f" />
            <div>
              <div className="stat-number">{user.points || 0}</div>
              <div className="stat-label">{t("progressPage.totalPoints")}</div>
            </div>
          </div>
          <div className="stat-card playful certs">
            <Award size={20} color="#4338ca" />
            <div>
              <div className="stat-number">{certCount}</div>
              <div className="stat-label">{t("nav.certificates")}</div>
            </div>
          </div>
        </div>
      )}

      {user && courses.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <h2>{t("home.continueLearning")}</h2>
          </div>
          <div className="continue-list">
            {courses.map((c, i) => {
              const gradientClass = ["gradient-green", "gradient-purple", "gradient-amber"][i % 3];
              return (
                <button
                  key={c._id}
                  className="continue-item"
                  onClick={() => goToSearch(c.displayTopic)}
                >
                  <div style={{ flex: 1 }}>
                    <div className="continue-title">{c.displayTopic}</div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill animated ${gradientClass}`}
                        style={{ width: `${c.bestScorePercent}%` }}
                      />
                    </div>
                  </div>
                  <ArrowRight size={16} />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
