import { useTranslation } from "react-i18next";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

const SITE_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "te", label: "తెలుగు" },
  { code: "es", label: "Español" },
];

export default function Settings() {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  return (
    <div>
      <h2 className="page-title fade-in">{t("nav.settings")}</h2>

      <div className="panel hover-lift fade-in-1">
        <h3 style={{ marginBottom: 14 }}>{t("settingsPage.appearance")}</h3>
        <div className="settings-row">
          <span>{t("settingsPage.theme")}</span>
          <button className="quiz-submit small" onClick={toggleTheme}>
            {theme === "light" ? t("settingsPage.switchToDark") : t("settingsPage.switchToLight")}
          </button>
        </div>
        <div className="settings-row">
          <span>{t("siteLanguageLabel")}</span>
          <select value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)}>
            {SITE_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {user && (
        <div className="panel hover-lift fade-in-2">
          <h3 style={{ marginBottom: 14 }}>{t("settingsPage.account")}</h3>
          <p style={{ color: "var(--text-muted)", fontSize: 13.5 }}>{user.name} · {user.email}</p>
        </div>
      )}
    </div>
  );
}
