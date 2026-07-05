import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Search, Sun, Moon, Flame, Star, LogOut } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

const SITE_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "te", label: "తెలుగు" },
  { code: "es", label: "Español" },
];

export default function Topbar() {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const handleSearch = (e) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/search?query=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <header className="topbar">
      <form className="topbar-search" onSubmit={handleSearch}>
        <Search size={16} className="topbar-search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
        />
      </form>

      <div className="topbar-controls">
        <select
          aria-label={t("siteLanguageLabel")}
          value={i18n.language}
          onChange={(e) => i18n.changeLanguage(e.target.value)}
        >
          {SITE_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.label}
            </option>
          ))}
        </select>

        <button className="icon-button" onClick={toggleTheme} title="Toggle theme">
          {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
        </button>

        {user ? (
          <div className="user-chip">
            <span className="stat-pill">
              <Flame size={14} /> {user.streakCount || 0}
            </span>
            <span className="stat-pill accent">
              <Star size={14} /> {user.points || 0}
            </span>
            <span className="user-name">{user.name}</span>
            <button className="icon-button" onClick={logout} title="Log out">
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <button className="login-button" onClick={() => navigate("/login")}>
            {t("nav.login")}
          </button>
        )}
      </div>
    </header>
  );
}
