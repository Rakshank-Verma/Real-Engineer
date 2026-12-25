import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import AppHeader from "../components/learn/AppHeader.jsx";
import { getTrack, tracks } from "../data/course.js";
import { widgets } from "../components/learn/widgets/index.js";

// Distinct simulations in a chapter: one simulator embedded several times counts once.
function chapterWidgets(chapter) {
  const names = chapter.sections.flatMap((s) => s.blocks.filter((b) => b.type === "widget" && widgets[b.name]).map((b) => b.name));
  return [...new Set(names)];
}

function countWidgets(chapters) {
  return chapters.reduce((n, c) => n + chapterWidgets(c).filter((name) => name !== "CourseRecap").length, 0);
}

const hours = (minutes) => `${Math.round(minutes / 6) / 10}h`;

function ArrowIcon() {
  return <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="arrow"><path d="M3.5 10h13m-5-5 5 5-5 5" /></svg>;
}

export default function Course({ trackId }) {
  const track = getTrack(trackId);
  const { chapters, modules, totalMinutes } = track;
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const simulations = useMemo(() => countWidgets(chapters), [chapters]);
  const first = chapters[0];

  const q = query.trim().toLowerCase();
  const matches = (c) => !q || `${c.title} ${c.summary} ${c.short}`.toLowerCase().includes(q);
  const moduleShown = (m) => moduleFilter === "all" || moduleFilter === m.id;
  const shownModules = modules.filter((m) => moduleShown(m) && m.chapters.some(matches));
  const shownCount = shownModules.reduce((n, m) => n + m.chapters.filter(matches).length, 0);

  useEffect(() => {
    document.title = `${track.title} · Real Engineer`;
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [location.hash, track.title]);

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="course-main">
        <nav className="track-tabs" aria-label="Courses">
          {tracks.map((t) => (
            <NavLink key={t.id} to={t.path} end>{t.title}</NavLink>
          ))}
        </nav>
        <section className="course-hero">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <span className="chapter-kicker"><span className="kicker-dot" aria-hidden="true" /> {track.kicker}</span>
            <h1>{track.heading[0]}<br /><span>{track.heading[1]}</span></h1>
            <p className="chapter-summary">
              {chapters.length} chapters, {track.blurb} Every chapter has an animated walkthrough, hands-on simulations
              and a quick check.
            </p>
            <div className="course-stats">
              <div><strong>{chapters.length}</strong><span>chapters</span></div>
              <div><strong>{hours(totalMinutes)}</strong><span>of lessons</span></div>
              <div><strong>{simulations}</strong><span>simulations</span></div>
              <div><strong>{chapters.reduce((n, c) => n + c.quiz.length, 0)}</strong><span>quiz questions</span></div>
            </div>
          </motion.div>

          <motion.div className="resume-card start-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}>
            <span className="resume-label">Start here</span>
            <strong className="resume-title">Chapter 1: {first.title}</strong>
            <span className="resume-meta">{first.minutes} min · then follow the modules in order, or jump to any topic.</span>
            <Link className="btn btn-primary btn-block" to={first.path}>
              Start chapter 1 <ArrowIcon />
            </Link>
            <ol className="course-outline" aria-label="Modules">
              {modules.map((m) => (
                <li key={m.id}>
                  <a href={`#${m.id}`} className={`course-outline-row tone-${m.tone}`}>
                    <span className="course-outline-num">{m.number}</span>
                    <span className="course-outline-name">{m.category}</span>
                    <span className="course-outline-meta">
                      {m.chapters.length} {m.chapters.length === 1 ? "chapter" : "chapters"} · {m.chapters.reduce((n, c) => n + c.minutes, 0)} min
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </motion.div>
        </section>

        <div className="course-toolbar">
          <label className="search-field">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5" /><path d="m12.3 12.3 4.7 4.7" /></svg>
            <input type="search" placeholder={track.search} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search chapters" />
          </label>
          <div className="module-filter" role="group" aria-label="Filter by module">
            <button
              type="button"
              className={`filter-chip${moduleFilter === "all" ? " is-active" : ""}`}
              aria-pressed={moduleFilter === "all"}
              onClick={() => setModuleFilter("all")}
            >
              All modules
            </button>
            {modules.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`filter-chip tone-${m.tone}${moduleFilter === m.id ? " is-active" : ""}`}
                aria-pressed={moduleFilter === m.id}
                onClick={() => setModuleFilter(moduleFilter === m.id ? "all" : m.id)}
              >
                <span className="filter-dot" aria-hidden="true" />
                {m.category}
              </button>
            ))}
          </div>
          <div className="toolbar-end">
            <span className="toolbar-note">{q ? `${shownCount} matching chapters` : `${chapters.length} chapters · ${modules.length} modules`}</span>
          </div>
        </div>

        {shownCount === 0 && (
          <div className="course-empty">
            <strong>No chapters match “{query}”.</strong>
            <button type="button" className="btn btn-sm" onClick={() => { setQuery(""); setModuleFilter("all"); }}>Clear filters</button>
          </div>
        )}

        {shownModules.map((module) => {
          const visible = module.chapters.filter(matches);
          const moduleMinutes = module.chapters.reduce((n, c) => n + c.minutes, 0);
          return (
            <section className={`module tone-${module.tone}`} id={module.id} key={module.id}>
              <div className="module-head">
                <span className="module-num">{module.number}</span>
                <div className="module-title">
                  <span className="module-cat">{module.category}</span>
                  <h2 className="module-h">{module.title}</h2>
                </div>
                <p>{module.description}</p>
                <div className="module-aside">
                  <div className="module-aside-stats">
                    <span><strong>{module.chapters.length}</strong> {module.chapters.length === 1 ? "chapter" : "chapters"}</span>
                    <span>{moduleMinutes} min</span>
                  </div>
                  <Link className="module-cta" to={module.chapters[0].path}>
                    Start module
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.5 10h13m-5-5 5 5-5 5" /></svg>
                  </Link>
                </div>
              </div>
              {/* One row per module on wide screens: as many columns as chapters, at least three. */}
              <div className="chapter-grid" style={{ "--n": Math.max(visible.length, 3) }}>
                {visible.map((c, i) => {
                  const widgetCount = chapterWidgets(c).length;
                  return (
                    <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.35, delay: i * 0.05 }}>
                      <Link to={c.path} className="chapter-card">
                        <div className="chapter-card-top">
                          <span className="chapter-card-num">{String(c.number).padStart(2, "0")}</span>
                          <span className="chapter-card-time">{c.minutes} min</span>
                        </div>
                        <h3 className="chapter-card-h">{c.title}</h3>
                        <p>{c.summary}</p>
                        <div className="chapter-card-meta">
                          <span>{c.walkthrough.diagram.steps.length}-step animation</span>
                          {widgetCount > 0 && <span>{widgetCount} simulation{widgetCount > 1 ? "s" : ""}</span>}
                          <span>{c.quiz.length} questions</span>
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
      <footer className="app-footer">
        <span>real engineer · {track.title}, explained with clarity.</span>
        {track.credit ? (
          <span>Original lessons following the chapter order of <em>{track.credit.book}</em>, {track.credit.detail}. Not affiliated with the book or its authors.</span>
        ) : (
          <span>Original lessons.</span>
        )}
      </footer>
    </div>
  );
}
