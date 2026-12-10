import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import ThemeToggle from "../components/ThemeToggle.jsx";
import useTheme from "../hooks/useTheme.js";
import { chapters, modules } from "../data/course.js";

function ArrowIcon({ diagonal = false }) {
  return (
    <svg
      aria-hidden="true"
      className="arrow-icon"
      viewBox="0 0 20 20"
      fill="none"
    >
      {diagonal ? (
        <path d="M5 15 15 5M6 5h9v9" />
      ) : (
        <path d="M3.5 10h13m-5-5 5 5-5 5" />
      )}
    </svg>
  );
}

function SystemDiagram() {
  return (
    <div
      className="architecture-card"
      role="img"
      aria-label="System architecture diagram showing requests flowing from users through a load balancer to application servers, a cache, and a database."
    >
      <div className="architecture-toolbar">
        <div className="window-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="architecture-file">architecture.sketch</span>
        <span className="architecture-status">
          <span /> SYSTEM MAP
        </span>
      </div>
      <div className="diagram">
        <svg
          className="diagram-connections"
          viewBox="0 0 600 360"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <path d="M112 180h70" />
          <path d="M292 180h54" />
          <path d="M416 180c36 0 28-83 64-83" />
          <path d="M416 180c36 0 28 83 64 83" />
          <path className="connection-dashed" d="M523 116v128" />
          <circle className="connection-dot dot-one" r="4" cx="147" cy="180" />
          <circle className="connection-dot dot-two" r="4" cx="320" cy="180" />
          <circle className="connection-dot dot-three" r="4" cx="449" cy="141" />
          <circle className="connection-dot dot-four" r="4" cx="449" cy="219" />
        </svg>

        <div className="diagram-node node-client">
          <span className="node-glyph glyph-client" aria-hidden="true">⌘</span>
          <span className="node-title">Client</span>
          <span className="node-subtitle">web · mobile</span>
        </div>
        <div className="diagram-node node-load-balancer">
          <span className="node-glyph glyph-router" aria-hidden="true">⇄</span>
          <span className="node-title">Load balancer</span>
          <span className="node-subtitle">traffic routing</span>
        </div>
        <div className="diagram-node node-services">
          <span className="node-glyph glyph-services" aria-hidden="true">▦</span>
          <span className="node-title">App services</span>
          <span className="node-subtitle">compute layer</span>
        </div>
        <div className="diagram-node node-cache">
          <span className="node-glyph glyph-cache" aria-hidden="true">ϟ</span>
          <span className="node-title">Cache</span>
          <span className="node-subtitle">fast reads</span>
        </div>
        <div className="diagram-node node-database">
          <span className="node-glyph glyph-database" aria-hidden="true">▤</span>
          <span className="node-title">Database</span>
          <span className="node-subtitle">durable storage</span>
        </div>
      </div>
      <div className="architecture-caption">
        <span><span className="caption-dot" /> A system is more than its parts.</span>
        <span>FOLLOW THE REQUEST <span aria-hidden="true">↗</span></span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { isDarkMode, toggleTheme } = useTheme();

  return (
    <div className={`landing-shell${isDarkMode ? " dark-mode" : ""}`}>
      <header className="site-header">
        <a className="brand" href="#" aria-label="Real Engineer home">
          <span className="brand-mark" aria-hidden="true">re<span>.</span></span>
          <span className="brand-name">real<span>engineer</span></span>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link to="/learn">Course</Link>
          <a href="#curriculum">Curriculum</a>
          <a href="#approach">Our approach</a>
        </nav>
        <div className="header-actions">
          <ThemeToggle isDarkMode={isDarkMode} onToggle={toggleTheme} />
          <Link className="header-cta" to="/learn">
            Start learning <ArrowIcon diagonal />
          </Link>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <motion.div
              className="eyebrow"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
            >
              <span className="eyebrow-dot" />
              A practical guide to system design
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.06 }}
            >
              Design systems
              <br />
              <span>that scale.</span>
            </motion.h1>
            <motion.p
              className="hero-description"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16 }}
            >
              Learn to reason about the architecture behind reliable software.
              Clear explanations, visual lessons, and the trade-offs that matter.
            </motion.p>
            <motion.div
              className="hero-actions"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.25 }}
            >
              <Link className="button-primary" to="/learn">
                Start learning <ArrowIcon />
              </Link>
              <a className="hero-note hero-note-link" href="#curriculum">
                Or browse all {chapters.length} chapters ↓
              </a>
            </motion.div>
            <div className="hero-proof">
              <span className="proof-rule" aria-hidden="true" />
              <span>Made for engineers who want to understand <strong>the whole system.</strong></span>
            </div>
          </div>
          <motion.div
            className="hero-art-wrap"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <SystemDiagram />
          </motion.div>
        </section>

        <section className="curriculum-section" id="curriculum">
          <div className="section-heading">
            <div>
              <span className="section-kicker">A CLEAR PATH THROUGH THE COMPLEXITY</span>
              <h2>From first principles<br /><span>to full systems.</span></h2>
            </div>
            <p>
              {chapters.length} animated chapters following Alex Xu&apos;s{" "}
              <em>System Design Interview</em> (Vol. 1), each with a walkthrough,
              simulations and a quick check.
            </p>
          </div>
          <div className="curriculum-grid">
            {modules.map((module, index) => (
              <motion.article
                className={`curriculum-card curriculum-${module.tone}`}
                key={module.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.42, delay: index * 0.07 }}
              >
                <div className="curriculum-card-top">
                  <span className="module-number">{module.number}</span>
                  <span className="module-marker" aria-hidden="true">
                    <span />
                  </span>
                </div>
                <span className="module-category">{module.category}</span>
                <h3>{module.title}</h3>
                <p>{module.description}</p>
                <ul>
                  {module.chapters.map((chapter) => (
                    <li key={chapter.id}>
                      <Link to={`/learn/${chapter.id}`}>{chapter.short}</Link>
                    </li>
                  ))}
                </ul>
                <Link className="module-start" to={`/learn/${module.chapters[0].id}`}>
                  Start module <ArrowIcon />
                </Link>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="approach-section" id="approach">
          <div className="approach-intro">
            <span className="section-kicker">LEARN TO THINK LIKE A SYSTEMS ENGINEER</span>
            <h2>Understand the<br /><span>why behind the design.</span></h2>
            <p>
              Great system design is not about memorizing diagrams. It is about
              asking better questions, weighing trade-offs, and making decisions
              you can explain.
            </p>
          </div>
          <div className="approach-steps">
            <article className="approach-step">
              <span className="step-number">01</span>
              <div>
                <h3>Build a mental model</h3>
                <p>See how core components work and where they fit.</p>
              </div>
            </article>
            <article className="approach-step">
              <span className="step-number">02</span>
              <div>
                <h3>Follow the trade-offs</h3>
                <p>Understand why every architecture is a set of choices.</p>
              </div>
            </article>
            <article className="approach-step">
              <span className="step-number">03</span>
              <div>
                <h3>Design with confidence</h3>
                <p>Bring the ideas together to reason through real systems.</p>
              </div>
            </article>
          </div>
        </section>

        <section className="closing-section">
          <div className="closing-orbit orbit-one" aria-hidden="true" />
          <div className="closing-orbit orbit-two" aria-hidden="true" />
          <span className="closing-kicker"><span /> YOUR NEXT DESIGN STARTS HERE</span>
          <h2>Think beyond<br /><span>the diagram.</span></h2>
          <p>Build the understanding to design what comes next.</p>
          <Link className="button-primary closing-button" to="/learn">
            Start the course <ArrowIcon />
          </Link>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#" aria-label="Real Engineer home">
          <span className="brand-mark" aria-hidden="true">re<span>.</span></span>
          <span className="brand-name">real<span>engineer</span></span>
        </a>
        <span className="footer-note">System design, explained with clarity.</span>
        <span className="footer-copyright">© {new Date().getFullYear()} real engineer</span>
      </footer>
    </div>
  );
}
