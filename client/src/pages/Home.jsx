import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Search, ArrowRight, Flame, Code2, Database, BrainCircuit,
  Globe2, Coffee, Terminal, PlayCircle, Sparkles, Bot, GraduationCap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";
import StreakCalendar from "../components/StreakCalendar";

const POPULAR_TOPICS = [
  { label: "Python", icon: Terminal, color: "cat-1" },
  { label: "C Programming", icon: Code2, color: "cat-5" },
  { label: "Data Science", icon: Database, color: "cat-3" },
  { label: "Machine Learning", icon: BrainCircuit, color: "cat-2" },
  { label: "Web Development", icon: Globe2, color: "cat-4" },
  { label: "Java", icon: Coffee, color: "cat-6" },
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
      <section className="hero-card fade-in">
        <div className="hero-blob b1" />
        <div className="hero-blob b2" />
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
            <Search size={16} color="#6b6f8a" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
            />
            <button type="submit">{t("searchButton")}</button>
          </form>
        </div>
        <div className="hero-media">
          <div className="hero-icon-badge">
            <GraduationCap size={64} />
          </div>
        </div>
      </section>

      <div className="topic-chip-row">
        {POPULAR_TOPICS.map(({ label, icon: Icon, color }, i) => (
          <button
            key={label}
            className={`topic-chip fade-in-${(i % 3) + 1}`}
            onClick={() => goToSearch(label)}
          >
            <span
              className="topic-chip-icon"
              style={{ background: `var(--${color}-soft)`, color: `var(--${color})` }}
            >
              <Icon size={18} />
            </span>
            {label}
          </button>
        ))}
      </div>

      {user && courses.length > 0 && (
        <section className="panel hover-lift">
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
        <section className="panel streak-panel hover-lift">
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div className="streak-icon">
                <Flame size={22} />
              </div>
              <div>
                <strong>{t("home.streakTitle", { count: user.streakCount || 0 })}</strong>
                <p>{t("home.streakSubtitle")}</p>
              </div>
            </div>
            <StreakCalendar
              streakCount={user.streakCount || 0}
              lastActivityDate={user.lastActivityDate}
            />
          </div>
        </section>
      )}

      <div className="feature-grid">
        {[
          { icon: PlayCircle, color: "cat-5", title: t("home.features.curatedTitle"), body: t("home.features.curatedBody") },
          { icon: Sparkles, color: "cat-2", title: t("home.features.quizTitle"), body: t("home.features.quizBody") },
          { icon: Bot, color: "cat-3", title: t("home.features.agentTitle"), body: t("home.features.agentBody") },
        ].map(({ icon: Icon, color, title, body }, i) => (
          <div key={title} className={`feature-card hover-lift fade-in-${i + 1}`}>
            <span
              className="feature-icon"
              style={{ background: `var(--${color}-soft)`, color: `var(--${color})` }}
            >
              <Icon size={20} />
            </span>
            <div className="feature-title">{title}</div>
            <div className="feature-body">{body}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
