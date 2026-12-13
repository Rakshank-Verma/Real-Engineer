import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useScroll, useSpring } from "framer-motion";
import AppHeader from "../components/learn/AppHeader.jsx";
import CourseSidebar from "../components/learn/CourseSidebar.jsx";
import FlowDiagram from "../components/learn/FlowDiagram.jsx";
import ContentBlocks from "../components/learn/ContentBlocks.jsx";
import Rich from "../components/learn/Rich.jsx";
import Quiz from "../components/learn/Quiz.jsx";
import { chapters, getChapter } from "../data/course.js";
import NotFound from "./NotFound.jsx";

function Arrow({ left = false }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="arrow">
      {left ? <path d="M16.5 10h-13m5-5-5 5 5 5" /> : <path d="M3.5 10h13m-5-5 5 5-5 5" />}
    </svg>
  );
}

function ReadingProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 });
  return <motion.div className="reading-progress" style={{ scaleX }} aria-hidden="true" />;
}

export default function Chapter() {
  const { chapterId } = useParams();
  const found = getChapter(chapterId);
  const [menuOpen, setMenuOpen] = useState(false);

  const chapter = found?.chapter;

  useEffect(() => {
    if (!chapter) return undefined;
    window.scrollTo(0, 0);
    const previous = document.title;
    document.title = `${chapter.number}. ${chapter.title} · Real Engineer`;
    return () => {
      document.title = previous;
    };
  }, [chapter]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  if (!found) return <NotFound />;

  const { module, prev, next } = found;

  return (
    <div className={`app-shell tone-${chapter.tone}`}>
      <ReadingProgress />
      <AppHeader onMenu={() => setMenuOpen((o) => !o)} menuOpen={menuOpen} />
      {menuOpen && <button type="button" className="sidebar-scrim" aria-label="Close chapter list" onClick={() => setMenuOpen(false)} />}

      <div className="chapter-layout">
        <CourseSidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />

        <main className="chapter-main" id="main">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/learn">Course</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/learn#${module.id}`}>{module.category}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Chapter {chapter.number}</span>
          </nav>

          <motion.header className="chapter-hero" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <span className="chapter-kicker">
              <span className="kicker-dot" aria-hidden="true" /> Chapter {String(chapter.number).padStart(2, "0")} of {chapters.length} · {module.category}
            </span>
            <h1>{chapter.title}</h1>
            <p className="chapter-summary">{chapter.summary}</p>
            <div className="chapter-meta">
              <span><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="M10 6v4l2.5 2" /></svg>{chapter.minutes} min</span>
              <span><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 5h12M4 10h12M4 15h8" /></svg>{chapter.sections.length} sections</span>
              <span><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6.5 4.2v11.6L16 10Z" /></svg>{chapter.walkthrough.diagram.steps.length}-step animation</span>
              <span><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7.5 7.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.4M10 14.5h.01" /><circle cx="10" cy="10" r="7.5" /></svg>{chapter.quiz.length}-question check</span>
            </div>
            <div className="objectives">
              <span className="objectives-title">What you&apos;ll learn</span>
              <ul>
                {chapter.objectives.map((o) => (
                  <li key={o}><Rich text={o} /></li>
                ))}
              </ul>
            </div>
          </motion.header>

          <section id="walkthrough" className="chapter-section">
            <span className="section-kicker-sm">Watch it work</span>
            <h2>Animated walkthrough</h2>
            <p className="prose-p">Press play, or step through with the arrows (←/→ when focused). Each step adds a component and shows the request flowing through the system.</p>
            <FlowDiagram diagram={chapter.walkthrough.diagram} title={chapter.walkthrough.title} />
          </section>

          {chapter.sections.map((section, i) => (
            <section id={section.id} className="chapter-section" key={section.id}>
              <span className="section-kicker-sm">{String(i + 1).padStart(2, "0")} · {section.kicker}</span>
              <h2>{section.title}</h2>
              <ContentBlocks blocks={section.blocks} />
            </section>
          ))}

          <section id="takeaways" className="chapter-section">
            <span className="section-kicker-sm">Remember</span>
            <h2>Key takeaways</h2>
            <ul className="takeaways">
              {chapter.takeaways.map((t, i) => (
                <motion.li key={t} initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
                  <span className="takeaway-check" aria-hidden="true">
                    <svg viewBox="0 0 16 16" fill="none"><path d="m4.5 8.3 2.3 2.2 4.7-5" /></svg>
                  </span>
                  <span><Rich text={t} /></span>
                </motion.li>
              ))}
            </ul>
          </section>

          <section id="check" className="chapter-section">
            <span className="section-kicker-sm">Quick check</span>
            <h2>Check your understanding</h2>
            <p className="prose-p">{chapter.quiz.length} questions. Each answer comes with an explanation, and you can retake the check as often as you like.</p>
            <Quiz key={chapter.id} questions={chapter.quiz} />
          </section>

          <nav className="pager" aria-label="Chapter navigation">
            {prev ? (
              <Link className="pager-link" to={`/learn/${prev.id}`}>
                <small><Arrow left /> Previous · Chapter {prev.number}</small>
                <strong>{prev.title}</strong>
              </Link>
            ) : <span />}
            {next ? (
              <Link className="pager-link is-next" to={`/learn/${next.id}`}>
                <small>Next · Chapter {next.number} <Arrow /></small>
                <strong>{next.title}</strong>
              </Link>
            ) : (
              <Link className="pager-link is-next" to="/learn">
                <small>Finished <Arrow /></small>
                <strong>Back to the course overview</strong>
              </Link>
            )}
          </nav>

          <p className="disclaimer">
            Original lessons following the chapter order of <em>System Design Interview: An Insider&apos;s Guide</em>, volumes 1 and 2
            (Alex Xu; volume 2 with Sahn Lam). Real Engineer isn&apos;t affiliated with the books or their authors.
          </p>
        </main>
      </div>
    </div>
  );
}
