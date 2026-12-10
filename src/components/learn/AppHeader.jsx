import { Link, NavLink } from "react-router-dom";
import ThemeToggle from "../ThemeToggle.jsx";
import useTheme from "../../hooks/useTheme.js";
import useProgress from "../../hooks/useProgress.js";
import { chapters } from "../../data/course.js";

export function Brand({ to = "/" }) {
  return (
    <Link className="brand" to={to} aria-label="Real Engineer home">
      <span className="brand-mark" aria-hidden="true">re<span>.</span></span>
      <span className="brand-name">real<span>engineer</span></span>
    </Link>
  );
}

export default function AppHeader({ onMenu, menuOpen }) {
  const { isDarkMode, toggleTheme } = useTheme();
  const progress = useProgress();
  const done = chapters.filter((c) => progress.completed[c.id]).length;
  const pct = Math.round((done / chapters.length) * 100);

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="app-header-left">
          {onMenu && (
            <button type="button" className="menu-button" onClick={onMenu} aria-expanded={menuOpen} aria-controls="course-sidebar" aria-label={menuOpen ? "Close chapter list" : "Open chapter list"}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                {menuOpen ? <path d="m5 5 10 10M15 5 5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
              </svg>
            </button>
          )}
          <Brand />
          <nav className="app-nav" aria-label="Main">
            <NavLink to="/learn" end>Course</NavLink>
            <NavLink to="/">About</NavLink>
          </nav>
        </div>
        <div className="app-header-right">
          <Link to="/learn" className="progress-pill" title={`${done} of ${chapters.length} chapters complete`}>
            <span className="progress-pill-ring" style={{ "--p": done / chapters.length }} aria-hidden="true" />
            <span>{pct}%<span className="progress-pill-label"> complete</span></span>
          </Link>
          <ThemeToggle isDarkMode={isDarkMode} onToggle={toggleTheme} />
        </div>
      </div>
    </header>
  );
}
