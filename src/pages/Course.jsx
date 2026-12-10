import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import AppHeader from "../components/learn/AppHeader.jsx";
import StatusIcon, { statusLabel } from "../components/learn/StatusIcon.jsx";
import useProgress, { chapterStatus, progressActions } from "../hooks/useProgress.js";
import { chapters, modules, totalMinutes } from "../data/course.js";
import { widgets } from "../components/learn/widgets/index.js";

// Distinct simulations in a chapter: one simulator embedded several times counts once.
function chapterWidgets(chapter) {
  const names = chapter.sections.flatMap((s) => s.blocks.filter((b) => b.type === "widget" && widgets[b.name]).map((b) => b.name));
  return [...new Set(names)];
}

function countWidgets() {
  return chapters.reduce((n, c) => n + chapterWidgets(c).filter((name) => name !== "CourseRecap").length, 0);
}

export default function Course() {
  const progress = useProgress();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [confirmReset, setConfirmReset] = useState(false);

  const done = chapters.filter((c) => progress.completed[c.id]).length;
  const ratio = done / chapters.length;
  const minutesLeft = chapters.filter((c) => !progress.completed[c.id]).reduce((s, c) => s + c.minutes, 0);
  const simulations = useMemo(countWidgets, []);

  // Resume where the learner left off, or the first chapter they haven't finished.
  const lastIndex = Math.max(0, chapters.findIndex((c) => c.id === progress.lastVisited));
  const resume =
    chapters.slice(lastIndex).find((c) => !progress.completed[c.id]) ||
    chapters.find((c) => !progress.completed[c.id]) ||
    chapters[0];
  const started = Object.keys(progress.visited).length > 0;

  const q = query.trim().toLowerCase();
  const matches = (c) => !q || `${c.title} ${c.summary} ${c.short}`.toLowerCase().includes(q);
  const shownCount = modules
    .filter((m) => moduleFilter === "all" || moduleFilter === m.id)
    .reduce((n, m) => n + m.chapters.filter(matches).length, 0);

  useEffect(() => {
    document.title = "Course · Real Engineer";
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [location.hash]);

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="course-main">
        <section className="course-hero">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <span className="chapter-kicker"><span className="kicker-dot" aria-hidden="true" /> System design course</span>
            <h1>Learn system design,<br /><span>one chapter at a time.</span></h1>
            <p className="chapter-summary">
              Sixteen chapters, from a single server to video platforms and file sync. Every chapter has an animated
              architecture walkthrough, hands-on simulations and a quick check to lock it in.
            </p>
            <div className="course-stats">
              <div><strong>{chapters.length}</strong><span>chapters</span></div>
              <div><strong>{Math.round(totalMinutes / 6) / 10}h</strong><span>of lessons</span></div>
              <div><strong>{simulations}</strong><span>simulations</span></div>
              <div><strong>{chapters.reduce((n, c) => n + c.quiz.length, 0)}</strong><span>quiz questions</span></div>
            </div>
          </motion.div>

          <motion.div className="resume-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}>
            <div className="resume-top">
              <div className="ring" style={{ "--p": ratio }}>
                <span><strong>{Math.round(ratio * 100)}%</strong><small>{done}/{chapters.length}</small></span>
              </div>
              <div>
                <span className="resume-label">{done === chapters.length ? "Course complete" : started ? "Continue learning" : "Start here"}</span>
                <strong className="resume-title">
                  {done === chapters.length ? "You finished every chapter." : `Chapter ${resume.number}: ${resume.title}`}
                </strong>
                <span className="resume-meta">{done === chapters.length ? "Revisit any chapter below." : `${resume.minutes} min · about ${Math.round(minutesLeft / 6) / 10}h left in the course`}</span>
              </div>
            </div>
            <Link className="btn btn-primary btn-block" to={`/learn/${resume.id}`}>
              {done === chapters.length ? "Review chapter 1" : started ? "Resume chapter" : "Start chapter 1"}
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="arrow"><path d="M3.5 10h13m-5-5 5 5-5 5" /></svg>
            </Link>
            <div className="module-progress">
              {modules.map((m) => {
                const md = m.chapters.filter((c) => progress.completed[c.id]).length;
                return (
                  <a key={m.id} href={`#${m.id}`} className={`module-progress-row tone-${m.tone}`}>
                    <span>{m.category}</span>
                    <span className="bar"><motion.span initial={{ width: 0 }} animate={{ width: `${(md / m.chapters.length) * 100}%` }} transition={{ duration: 0.8, delay: 0.2 }} /></span>
                    <span>{md}/{m.chapters.length}</span>
                  </a>
                );
              })}
            </div>
          </motion.div>
        </section>

        <div className="course-toolbar">
          <label className="search-field">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5" /><path d="m12.3 12.3 4.7 4.7" /></svg>
            <input type="search" placeholder="Search: cache, queue, chat…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search chapters" />
          </label>
          <div className="module-filter" role="group" aria-label="Filter by module">
            {[{ id: "all", label: "All modules" }, ...modules.map((m) => ({ id: m.id, label: m.category, tone: m.tone }))].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-chip${f.tone ? ` tone-${f.tone}` : ""}${moduleFilter === f.id ? " is-active" : ""}`}
                aria-pressed={moduleFilter === f.id}
                onClick={() => setModuleFilter(f.id)}
              >
                {f.tone && <span className="filter-dot" aria-hidden="true" />}
                {f.label}
              </button>
            ))}
          </div>
          <div className="toolbar-end">
            {confirmReset ? (
              <span className="reset-confirm">
                Reset all progress?
                <button type="button" className="btn btn-danger btn-sm" onClick={() => { progressActions.reset(); setConfirmReset(false); }}>Reset</button>
                <button type="button" className="btn btn-text btn-sm" onClick={() => setConfirmReset(false)}>Cancel</button>
              </span>
            ) : (
              <>
                <span className="toolbar-note">{q ? `${chapters.filter(matches).length} matching chapters` : "Progress is saved in this browser"}</span>
                {started && (
                  <button type="button" className="btn btn-text btn-sm" onClick={() => setConfirmReset(true)}>Reset</button>
                )}
              </>
            )}
          </div>
        </div>

        {shownCount === 0 && (
          <div className="course-empty">
            <strong>No chapters match “{query}”.</strong>
            <button type="button" className="btn btn-sm" onClick={() => { setQuery(""); setModuleFilter("all"); }}>Clear filters</button>
          </div>
        )}

        {modules.map((module) => {
          if (moduleFilter !== "all" && moduleFilter !== module.id) return null;
          const visible = module.chapters.filter(matches);
          if (visible.length === 0) return null;
          const moduleDone = module.chapters.filter((c) => progress.completed[c.id]).length;
          const moduleMinutes = module.chapters.reduce((n, c) => n + c.minutes, 0);
          const nextInModule = module.chapters.find((c) => !progress.completed[c.id]);
          const moduleStarted = module.chapters.some((c) => progress.visited[c.id]);
          return (
            <section className={`module tone-${module.tone}`} id={module.id} key={module.id}>
              <div className="module-head">
                <span className="module-num">{module.number}</span>
                <div className="module-title">
                  <span className="module-cat">{module.category}</span>
                  <h2>{module.title}</h2>
                </div>
                <p>{module.description}</p>
                <div className="module-aside">
                  <div className="module-aside-stats">
                    <span><strong>{moduleDone}/{module.chapters.length}</strong> done</span>
                    <span>{moduleMinutes} min</span>
                  </div>
                  <span className="bar" aria-hidden="true"><span style={{ width: `${(moduleDone / module.chapters.length) * 100}%` }} /></span>
                  <Link className="module-cta" to={`/learn/${(nextInModule ?? module.chapters[0]).id}`}>
                    {!nextInModule ? "Review" : moduleStarted ? "Continue" : "Start module"}
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3.5 10h13m-5-5 5 5-5 5" /></svg>
                  </Link>
                </div>
              </div>
              {/* One row per module on wide screens: as many columns as chapters, at least three. */}
              <div className="chapter-grid" style={{ "--n": Math.max(visible.length, 3) }}>
                {visible.map((c, i) => {
                  const status = chapterStatus(progress, c.id);
                  const score = progress.quiz[c.id];
                  const widgetCount = chapterWidgets(c).length;
                  return (
                    <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.35, delay: i * 0.05 }}>
                      <Link to={`/learn/${c.id}`} className={`chapter-card is-${status}`}>
                        <div className="chapter-card-top">
                          <span className="chapter-card-num">{String(c.number).padStart(2, "0")}</span>
                          <span className="chapter-card-status"><StatusIcon status={status} />{statusLabel[status]}</span>
                        </div>
                        <h3>{c.title}</h3>
                        <p>{c.summary}</p>
                        <div className="chapter-card-meta">
                          <span>{c.minutes} min</span>
                          <span>{c.walkthrough.diagram.steps.length}-step animation</span>
                          {widgetCount > 0 && <span>{widgetCount} simulation{widgetCount > 1 ? "s" : ""}</span>}
                          {score && <span className="score">Quiz {score.best ?? score.score}/{score.total}</span>}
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
        <span>real engineer · System design, explained with clarity.</span>
        <span>Original lessons following <em>System Design Interview, Vol. 1</em>. Not affiliated with the book or its author.</span>
      </footer>
    </div>
  );
}
