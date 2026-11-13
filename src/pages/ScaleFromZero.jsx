import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import ThemeToggle from "../components/ThemeToggle.jsx";
import useTheme from "../hooks/useTheme.js";

const stages = [
  {
    name: "One machine",
    label: "A useful starting point",
    description:
      "One application process and one database are enough to validate an idea. Fewer moving parts make the first version easy to build and operate.",
    nodes: [
      { type: "client", title: "Clients", subtitle: "web · mobile" },
      { type: "app", title: "Application", subtitle: "logic + data" },
    ],
  },
  {
    name: "Separate the data",
    label: "Give each layer room",
    description:
      "Move persistent data to its own database service. App capacity and storage can now be scaled independently, and each tier has a clearer job.",
    nodes: [
      { type: "client", title: "Clients", subtitle: "web · mobile" },
      { type: "app", title: "Application", subtitle: "stateless logic" },
      { type: "database", title: "Database", subtitle: "durable data" },
    ],
  },
  {
    name: "Cache frequent reads",
    label: "Avoid repeated work",
    description:
      "Keep commonly requested results close to the application. A cache can reduce database load, provided the system has a clear plan for freshness and misses.",
    nodes: [
      { type: "client", title: "Clients", subtitle: "web · mobile" },
      { type: "app", title: "Application", subtitle: "request handling" },
      { type: "cache", title: "Cache", subtitle: "hot data" },
      { type: "database", title: "Database", subtitle: "source of truth" },
    ],
  },
  {
    name: "Add capacity",
    label: "Spread incoming work",
    description:
      "When one app instance is no longer enough, place a load balancer in front of several instances. Keep shared state outside the instances so any one can handle a request.",
    nodes: [
      { type: "client", title: "Clients", subtitle: "web · mobile" },
      { type: "balancer", title: "Load balancer", subtitle: "route requests" },
      { type: "replicas", title: "App replicas", subtitle: "shared-nothing" },
      { type: "cache", title: "Cache", subtitle: "hot data" },
      { type: "database", title: "Database", subtitle: "durable data" },
    ],
  },
];

const sections = [
  { id: "starting-point", number: "01", label: "Start with one machine" },
  { id: "separate-layers", number: "02", label: "Separate responsibilities" },
  { id: "reduce-work", number: "03", label: "Do less work per request" },
  { id: "add-capacity", number: "04", label: "Scale out deliberately" },
  { id: "check-your-thinking", number: "05", label: "Check your thinking" },
];

const answers = [
  "Because a request should be able to reach any healthy instance without losing the user’s session.",
  "Because a load balancer needs the application servers to use the same programming language.",
  "Because a cache can only work when the application has exactly one instance.",
];

function ArrowRight() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M3.5 10h13m-5-5 5 5-5 5" />
    </svg>
  );
}

function ArchitectureStage({ stage }) {
  const { nodes } = stages[stage];

  return (
    <div
      className={`lesson-architecture lesson-architecture-${stage}`}
      role="img"
      aria-label={`Architecture at stage ${stage + 1}: ${nodes.map((node) => node.title).join(", ")}.`}
    >
      <div className="lesson-diagram-topline">
        <span><span className="lesson-live-dot" /> REQUEST PATH</span>
        <span>STAGE 0{stage + 1}</span>
      </div>
      <div className="lesson-diagram-canvas">
        {nodes.map((node, index) => (
          <div className="lesson-diagram-item" key={`${node.type}-${index}`}>
            <div className={`lesson-node lesson-node-${node.type}`}>
              <span className="lesson-node-icon" aria-hidden="true">
                {node.type === "client" && "↗"}
                {node.type === "app" && "⌘"}
                {node.type === "balancer" && "⇄"}
                {node.type === "replicas" && "▦"}
                {node.type === "cache" && "ϟ"}
                {node.type === "database" && "▤"}
              </span>
              <span className="lesson-node-title">{node.title}</span>
              <span className="lesson-node-subtitle">{node.subtitle}</span>
            </div>
            {index < nodes.length - 1 && (
              <span className="lesson-connector" aria-hidden="true">
                <span />
                <ArrowRight />
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="lesson-diagram-footnote">
        Add a component when it solves a real constraint—not just because it exists.
      </p>
    </div>
  );
}

function Insight({ label, children }) {
  return (
    <aside className="lesson-insight">
      <span>{label}</span>
      <p>{children}</p>
    </aside>
  );
}

export default function ScaleFromZero() {
  const { isDarkMode, toggleTheme } = useTheme();
  const [activeStage, setActiveStage] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const currentStage = stages[activeStage];

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Scale from Zero to Millions — Real Engineer";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className={`lesson-shell${isDarkMode ? " dark-mode" : ""}`}>
      <header className="lesson-header">
        <Link className="brand" to="/" aria-label="Real Engineer home">
          <span className="brand-mark" aria-hidden="true">re<span>.</span></span>
          <span className="brand-name">real<span>engineer</span></span>
        </Link>
        <div className="lesson-header-right">
          <span className="lesson-header-label">SYSTEM DESIGN · LESSON 01</span>
          <ThemeToggle isDarkMode={isDarkMode} onToggle={toggleTheme} />
        </div>
      </header>

      <main>
        <div className="lesson-breadcrumb">
          <Link to="/">Curriculum</Link>
          <span aria-hidden="true">/</span>
          <span>Scaling fundamentals</span>
        </div>

        <section className="lesson-hero">
          <motion.div
            className="lesson-hero-copy"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="lesson-eyebrow"><span /> THE SCALING JOURNEY</span>
            <h1>Scale from zero<br />to <span>millions.</span></h1>
            <p>
              A system that serves ten people and one that serves ten million
              rarely look the same. Learn how to evolve an architecture one
              constraint at a time.
            </p>
            <div className="lesson-meta">
              <span>8 min read</span><span aria-hidden="true">·</span>
              <span>5 ideas</span><span aria-hidden="true">·</span>
              <span>Interactive walkthrough</span>
            </div>
          </motion.div>
          <motion.div
            className="lesson-stage-card"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <div className="stage-card-heading">
              <div>
                <span className="lesson-section-kicker">ARCHITECTURE, EVOLVED</span>
                <h2>{currentStage.label}</h2>
              </div>
              <span className="stage-count">0{activeStage + 1} / 04</span>
            </div>
            <ArchitectureStage stage={activeStage} />
            <div className="stage-controls" aria-label="Explore architecture stages">
              {stages.map((stage, index) => (
                <button
                  type="button"
                  className={`stage-control${activeStage === index ? " is-active" : ""}`}
                  key={stage.name}
                  onClick={() => setActiveStage(index)}
                  aria-pressed={activeStage === index}
                >
                  <span>0{index + 1}</span>{stage.name}
                </button>
              ))}
            </div>
            <p className="stage-description" aria-live="polite">
              {currentStage.description}
            </p>
          </motion.div>
        </section>

        <div className="lesson-layout">
          <aside className="lesson-toc" aria-label="Lesson contents">
            <span className="lesson-toc-heading">IN THIS LESSON</span>
            {sections.map((section) => (
              <a href={`#${section.id}`} key={section.id}>
                <span>{section.number}</span>{section.label}
              </a>
            ))}
            <div className="lesson-source-note">
              <span>INDEPENDENT LESSON</span>
              <p>Original explanations and examples, created for Real Engineer.</p>
            </div>
          </aside>

          <article className="lesson-article">
            <section id="starting-point">
              <span className="lesson-section-kicker">01 — BEGIN WITH THE SIMPLEST USEFUL SHAPE</span>
              <h2>Start with one machine</h2>
              <p>
                Imagine a small product with a handful of users. A single
                application server can receive requests, run the product logic,
                and read or write to a database on the same machine. It is
                inexpensive, easy to reason about, and gives a team a fast way
                to learn what users actually need.
              </p>
              <p>
                That simplicity is a feature. Early on, the biggest risk may be
                building the wrong product—not running out of compute. Keep the
                first architecture easy to change, and let observed demand guide
                the next step.
              </p>
              <Insight label="A useful default">
                Choose the simplest design that meets today’s reliability and
                performance needs. Measure before adding machinery.
              </Insight>
            </section>

            <section id="separate-layers">
              <span className="lesson-section-kicker">02 — GIVE EACH TIER A CLEAR JOB</span>
              <h2>Separate responsibilities</h2>
              <p>
                As usage grows, the application and its data store compete for
                memory, CPU, and disk. Moving the database to a separate service
                gives each tier independent resources and makes bottlenecks
                easier to observe.
              </p>
              <p>
                This separation introduces a network boundary. Requests can
                fail, connections take time, and credentials need protection.
                Scaling is not free capacity: every new boundary adds
                operational work that the design must account for.
              </p>
              <Insight label="Watch for">
                A separate database can become the new bottleneck. Track
                connection counts, query latency, and storage growth together.
              </Insight>
            </section>

            <section id="reduce-work">
              <span className="lesson-section-kicker">03 — REUSE WORK WHEN IT IS SAFE</span>
              <h2>Do less work per request</h2>
              <p>
                If many requests ask for the same relatively stable data, a
                cache can return a recent result without querying the database
                every time. For static files, a content delivery network can
                serve copies closer to users and reduce repeated trips to the
                origin.
              </p>
              <p>
                A cached value can be old. Decide what freshness means for each
                kind of data, how entries expire, and what happens when the
                cache is empty or unavailable. Faster reads are useful only
                when the result is still trustworthy.
              </p>
              <Insight label="Trade-off">
                Caching exchanges simpler reads for harder questions about
                freshness, invalidation, and cache failure.
              </Insight>
            </section>

            <section id="add-capacity">
              <span className="lesson-section-kicker">04 — ADD CAPACITY IN THE DIRECTION YOU NEED</span>
              <h2>Scale out deliberately</h2>
              <p>
                A single application server has a limit. Multiple instances can
                handle more requests, and a load balancer can route traffic
                across healthy instances. This works best when any instance can
                handle any request.
              </p>
              <p>
                Keep durable user data in shared storage rather than in one
                server’s memory. Move long-running work—such as generating a
                report or sending a batch of notifications—to a queue, so the
                user-facing request can finish quickly and workers can process
                jobs at a controlled pace.
              </p>
              <Insight label="Design principle">
                Add a replica only after the application can safely share work:
                make instance-local state temporary, observable, and
                nonessential to correctness.
              </Insight>
            </section>

            <section className="lesson-quiz" id="check-your-thinking">
              <span className="lesson-section-kicker">05 — QUICK CHECK</span>
              <h2>Why keep app instances stateless?</h2>
              <p>
                You have added a second app server behind a load balancer.
                What is the main reason not to store a user’s session only in
                one server’s local memory?
              </p>
              <div className="quiz-options">
                {answers.map((answer, index) => {
                  const isSelected = selectedAnswer === index;
                  const isCorrect = index === 0;
                  return (
                    <button
                      type="button"
                      className={`quiz-option${isSelected ? (isCorrect ? " is-correct" : " is-incorrect") : ""}`}
                      key={answer}
                      onClick={() => setSelectedAnswer(index)}
                      aria-pressed={isSelected}
                    >
                      <span className="quiz-option-letter">{String.fromCharCode(65 + index)}</span>
                      <span>{answer}</span>
                    </button>
                  );
                })}
              </div>
              {selectedAnswer !== null && (
                <p className={`quiz-feedback${selectedAnswer === 0 ? " is-correct" : ""}`} aria-live="polite">
                  {selectedAnswer === 0
                    ? "Exactly. If a request can land on any healthy instance, local session state can disappear or be missing. Shared session storage or stateless credentials let replicas cooperate."
                    : "Not quite. Focus on what happens when consecutive requests from the same user reach different healthy instances."}
                </p>
              )}
            </section>

            <div className="lesson-disclaimer">
              This is original educational material about general system design
              principles. It is not a reproduction of, or affiliated with,
              Alex Xu&apos;s books.
            </div>

            <Link className="lesson-next-link" to="/#curriculum">
              <span>
                <small>UP NEXT</small>
                <strong>Explore the system design roadmap</strong>
              </span>
              <ArrowRight />
            </Link>
          </article>
        </div>
      </main>

      <footer className="lesson-footer">
        <Link className="brand" to="/" aria-label="Real Engineer home">
          <span className="brand-mark" aria-hidden="true">re<span>.</span></span>
          <span className="brand-name">real<span>engineer</span></span>
        </Link>
        <span>Build understanding, one system at a time.</span>
      </footer>
    </div>
  );
}
