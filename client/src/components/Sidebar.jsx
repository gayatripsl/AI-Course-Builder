import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Home,
  BookMarked,
  BarChart3,
  Award,
  Settings,
  GraduationCap,
  LogIn,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Sidebar() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const navItem = (to, Icon, label) => (
    <NavLink
      to={to}
      className={({ isActive }) => "nav-item" + (isActive ? " active" : "")}
    >
      <Icon size={18} />
      <span>{label}</span>
    </NavLink>
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">
          <GraduationCap size={18} />
        </div>
        <span className="brand-name">{t("appName")}</span>
      </div>

      <nav className="sidebar-nav">
        {navItem("/", Home, t("nav.home"))}
        {navItem("/my-courses", GraduationCap, t("nav.myCourses"))}
        {navItem("/bookmarks", BookMarked, t("nav.bookmarks"))}
        {navItem("/progress", BarChart3, t("nav.progress"))}
        {navItem("/certificates", Award, t("nav.certificates"))}
        {navItem("/settings", Settings, t("nav.settings"))}
      </nav>

      {!user && (
        <NavLink to="/login" className="sidebar-login-cta">
          <LogIn size={16} />
          <span>{t("nav.loginToSave")}</span>
        </NavLink>
      )}
    </aside>
  );
}
