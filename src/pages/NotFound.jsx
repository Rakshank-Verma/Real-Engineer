import { Link } from "react-router-dom";
import AppHeader from "../components/learn/AppHeader.jsx";
import { tracks } from "../data/course.js";

export default function NotFound() {
  return (
    <div className="app-shell">
      <AppHeader />
      <main className="not-found">
        <span className="chapter-kicker"><span className="kicker-dot" aria-hidden="true" /> 404</span>
        <h1>This page doesn&apos;t exist.</h1>
        <p className="chapter-summary">The link may be outdated. Every course is one click away.</p>
        <div className="not-found-actions">
          {tracks.map((t) => (
            <Link key={t.id} className="btn btn-primary" to={t.path}>{t.title}</Link>
          ))}
          <Link className="btn btn-ghost" to="/">Home</Link>
        </div>
      </main>
    </div>
  );
}
