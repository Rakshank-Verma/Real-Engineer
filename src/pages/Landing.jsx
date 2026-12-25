import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import ThemeToggle from "../components/ThemeToggle.jsx";
import useTheme from "../hooks/useTheme.js";
import { tracks } from "../data/course.js";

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

const TRACK_COPY = {
  "system-design": {
    heading: ["From first principles", "to full systems."],
  },
  networking: {
    heading: ["From packets", "to production."],
  },
  "operating-systems": {
    heading: ["From processes", "to file systems."],
  },
};

// "a, b and c": the course list, written out.
function listTitles(items) {
  const names = items.map((t) => t.title.toLowerCase());
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
}

const hours = (minutes) => `${Math.round(minutes / 6) / 10}h`;

// The curriculum on the home page: one card per topic, each opening its own course.
function Topics() {
  const totalChapters = tracks.reduce((n, t) => n + t.chapters.length, 0);
  return (
    <section className="curriculum-section" id="curriculum">
      <div className="section-heading">
        <div>
          <span className="section-kicker">THE CURRICULUM</span>
          <h2>Pick a topic.<br /><span>Go deep.</span></h2>
        </div>
        <p>
          {tracks.length} separate courses and {totalChapters} animated chapters, each with a walkthrough,
          simulations and a quick check.
        </p>
      </div>
      <div className="topic-grid">
        {tracks.map((t, index) => {
          const copy = TRACK_COPY[t.id] ?? { heading: t.heading };
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.42, delay: index * 0.07 }}
            >
              <Link className="topic-card" to={t.path} id={t.id}>
                <div className="topic-card-top">
                  <span className="topic-card-num">{String(index + 1).padStart(2, "0")}</span>
                  <span className="topic-card-meta">
                    {t.modules.length} modules · {t.chapters.length} chapters · {hours(t.totalMinutes)}
                  </span>
                </div>
                <h3>{t.title}</h3>
                <p className="topic-card-tagline">{copy.heading[0]} <span>{copy.heading[1]}</span></p>
                <p>{t.chapters.length} chapters, {t.blurb}</p>
                <ul className="topic-card-modules" aria-label={`${t.title} modules`}>
                  {t.modules.map((m) => (
                    <li key={m.id}>{m.category}</li>
                  ))}
                </ul>
                <span className="topic-card-cta">
                  Start the {t.title.toLowerCase()} course <ArrowIcon />
                </span>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

// One hero sketch per topic. Every scene uses the same five slots (a → b → c → d / e),
// so the connections stay put and only the labels change. A topic without a scene is skipped.
const SCENES = {
  "system-design": {
    file: "system-design.sketch",
    status: "SYSTEM MAP",
    caption: "A system is more than its parts.",
    label: "System design sketch: requests flow from clients through a load balancer to app services, which read from a cache and a database.",
    nodes: [
      { slot: "a", glyph: "⌘", tone: "blue", title: "Client", sub: "web · mobile" },
      { slot: "b", glyph: "⇄", tone: "teal", title: "Load balancer", sub: "traffic routing" },
      { slot: "c", glyph: "▦", tone: "violet", title: "App services", sub: "compute layer" },
      { slot: "d", glyph: "ϟ", tone: "amber", title: "Cache", sub: "fast reads" },
      { slot: "e", glyph: "▤", tone: "green", title: "Database", sub: "durable storage" },
    ],
  },
  networking: {
    file: "networking.sketch",
    status: "PACKET PATH",
    caption: "Every request is a journey.",
    label: "Networking sketch: a browser resolves a name with DNS, connects to a CDN edge, which answers from its cache or fetches from the origin.",
    nodes: [
      { slot: "a", glyph: "⌂", tone: "blue", title: "Browser", sub: "HTTPS request" },
      { slot: "b", glyph: "⌕", tone: "teal", title: "DNS resolver", sub: "name → IP" },
      { slot: "c", glyph: "◎", tone: "violet", title: "CDN edge", sub: "TLS 1.3 · anycast" },
      { slot: "d", glyph: "ϟ", tone: "amber", title: "Edge cache", sub: "hit · ~15 ms" },
      { slot: "e", glyph: "▤", tone: "green", title: "Origin", sub: "miss · ~180 ms" },
    ],
  },
  "operating-systems": {
    file: "operating-systems.sketch",
    status: "KERNEL MAP",
    caption: "Everything runs through the kernel.",
    label: "Operating systems sketch: a process traps into the kernel through a system call; the kernel schedules the CPU and maps memory and disk.",
    nodes: [
      { slot: "a", glyph: "▣", tone: "blue", title: "Process", sub: "user mode" },
      { slot: "b", glyph: "⇣", tone: "teal", title: "System call", sub: "trap into kernel" },
      { slot: "c", glyph: "◈", tone: "violet", title: "Kernel", sub: "scheduler · VM · FS" },
      { slot: "d", glyph: "ϟ", tone: "amber", title: "CPU", sub: "time-sliced" },
      { slot: "e", glyph: "▤", tone: "green", title: "Memory & disk", sub: "pages · files" },
    ],
  },
};

const SCENE_TRACKS = tracks.filter((t) => SCENES[t.id]);
const SCENE_MS = 6500;

function TopicSketch() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const reduceMotion = useReducedMotion();
  const track = SCENE_TRACKS[index];
  const scene = SCENES[track.id];

  // Rotate through the topics until someone picks one, while not hovered.
  useEffect(() => {
    if (pinned || paused || reduceMotion || SCENE_TRACKS.length < 2) return undefined;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % SCENE_TRACKS.length), SCENE_MS);
    return () => clearTimeout(timer);
  }, [index, pinned, paused, reduceMotion]);

  const pick = (i) => {
    setIndex(i);
    setPinned(true);
  };

  return (
    <figure
      className="architecture-card"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="architecture-toolbar">
        <div className="window-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="architecture-file">{scene.file}</span>
        <span className="architecture-status">
          <span /> {scene.status}
        </span>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={track.id}
          className="diagram"
          role="img"
          aria-label={scene.label}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35 }}
        >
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
          {scene.nodes.map((n) => (
            <div className={`diagram-node slot-${n.slot}`} key={n.slot}>
              <span className={`node-glyph glyph-${n.tone}`} aria-hidden="true">{n.glyph}</span>
              <span className="node-title">{n.title}</span>
              <span className="node-subtitle">{n.sub}</span>
            </div>
          ))}
        </motion.div>
      </AnimatePresence>
      <figcaption className="architecture-caption">
        <span><span className="caption-dot" /> {scene.caption}</span>
        {SCENE_TRACKS.length > 1 && (
          <span className="sketch-tabs" role="group" aria-label="Show the sketch for a topic">
            {SCENE_TRACKS.map((t, i) => (
              <button
                type="button"
                key={t.id}
                className={i === index ? "is-active" : undefined}
                aria-pressed={i === index}
                onClick={() => pick(i)}
              >
                {t.title}
              </button>
            ))}
          </span>
        )}
      </figcaption>
    </figure>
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
          {tracks.map((t) => (
            <Link to={t.path} key={t.id}>{t.title}</Link>
          ))}
          <a href="#approach">Our approach</a>
        </nav>
        <div className="header-actions">
          <ThemeToggle isDarkMode={isDarkMode} onToggle={toggleTheme} />
          <a className="header-cta" href="#curriculum">
            Browse courses <ArrowIcon diagonal />
          </a>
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
              Core engineering, visually explained
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.06 }}
            >
              Learn how software
              <br />
              <span>really works.</span>
            </motion.h1>
            <motion.p
              className="hero-description"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16 }}
            >
              Animated, hands-on courses on the core topics every engineer builds on,
              starting with {listTitles(tracks)}. Clear explanations, interactive
              simulations, and the trade-offs that matter.
            </motion.p>
            <motion.div
              className="hero-actions"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.25 }}
            >
              {tracks.map((t, i) => (
                <Link className={i === 0 ? "button-primary" : "button-secondary"} to={t.path} key={t.id}>
                  {t.title} <ArrowIcon />
                </Link>
              ))}
              <a className="hero-note hero-note-link" href="#curriculum">
                Or see every topic ↓
              </a>
            </motion.div>
            <div className="hero-proof">
              <span className="proof-rule" aria-hidden="true" />
              <span>Made for engineers who want to know <strong>what happens under the hood.</strong></span>
            </div>
          </div>
          <motion.div
            className="hero-art-wrap"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <TopicSketch />
          </motion.div>
        </section>

        <Topics />

        <section className="approach-section" id="approach">
          <div className="approach-intro">
            <span className="section-kicker">LEARN TO THINK LIKE A REAL ENGINEER</span>
            <h2>Know the why,<br /><span>not just the what.</span></h2>
            <p>
              Great engineering is not about memorizing answers. It is about
              knowing what happens underneath, weighing trade-offs, and making
              decisions you can explain.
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
                <p>Understand why every design is a set of choices.</p>
              </div>
            </article>
            <article className="approach-step">
              <span className="step-number">03</span>
              <div>
                <h3>Reason with confidence</h3>
                <p>Bring the ideas together to work through real problems.</p>
              </div>
            </article>
          </div>
        </section>

        <section className="closing-section">
          <div className="closing-orbit orbit-one" aria-hidden="true" />
          <div className="closing-orbit orbit-two" aria-hidden="true" />
          <span className="closing-kicker"><span /> GO BELOW THE SURFACE</span>
          <h2>Think below<br /><span>the abstraction.</span></h2>
          <p>Build the understanding to engineer what comes next.</p>
          <div className="closing-actions">
            {tracks.map((t) => (
              <Link className="button-primary closing-button" to={t.path} key={t.id}>
                Start {t.title.toLowerCase()} <ArrowIcon />
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#" aria-label="Real Engineer home">
          <span className="brand-mark" aria-hidden="true">re<span>.</span></span>
          <span className="brand-name">real<span>engineer</span></span>
        </a>
        <span className="footer-note">Core engineering topics, explained with clarity.</span>
        <span className="footer-copyright">© {new Date().getFullYear()} real engineer</span>
      </footer>
    </div>
  );
}
