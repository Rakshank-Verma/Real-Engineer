import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame from "./WidgetFrame.jsx";

// A tiny made-up web. `same` marks a page whose content duplicates another page.
const pages = {
  "a.dev": { x: 70, y: 150, links: ["a.dev/about", "a.dev/blog", "b.dev"] },
  "a.dev/about": { x: 220, y: 50, links: ["a.dev"] },
  "a.dev/blog": { x: 220, y: 150, links: ["a.dev/blog/1", "a.dev/blog/2"] },
  "b.dev": { x: 220, y: 250, links: ["b.dev/docs", "a.dev"] },
  "a.dev/blog/1": { x: 390, y: 95, links: ["c.dev", "b.dev"] },
  "a.dev/blog/2": { x: 390, y: 170, links: ["c.dev"], same: "a.dev/blog/1" },
  "b.dev/docs": { x: 390, y: 250, links: ["c.dev"] },
  "c.dev": { x: 540, y: 150, links: ["c.dev/private", "a.dev"] },
  "c.dev/private": { x: 540, y: 250, links: [], blocked: true },
};
const SEED = "a.dev";

const initial = () => ({ frontier: [SEED], seen: new Set([SEED]), status: { [SEED]: "queued" }, current: null, log: [{ id: 0, text: `Seed URL ${SEED} added to the frontier`, tone: "info" }], downloads: 0 });

export default function CrawlerSim() {
  const [s, setS] = useState(initial);
  const [auto, setAuto] = useState(false);
  const done = s.frontier.length === 0;

  function step() {
    setS((prev) => {
      if (prev.frontier.length === 0) return prev;
      const [url, ...rest] = prev.frontier;
      const page = pages[url];
      const status = { ...prev.status };
      const seen = new Set(prev.seen);
      const frontier = [...rest];
      const log = [...prev.log];
      let { downloads } = prev;
      const add = (text, tone) => log.unshift({ id: log.length + Math.random(), text, tone });

      if (page.blocked) {
        status[url] = "blocked";
        add(`${url} skipped: robots.txt disallows it`, "warn");
      } else {
        downloads += 1;
        if (page.same && status[page.same] === "done") {
          status[url] = "dup";
          add(`${url} downloaded, but its content matches ${page.same}. Discarded.`, "warn");
        } else {
          status[url] = "done";
          const fresh = page.links.filter((l) => !seen.has(l));
          const dupes = page.links.length - fresh.length;
          fresh.forEach((l) => {
            seen.add(l);
            status[l] = "queued";
            frontier.push(l);
          });
          add(
            `${url} parsed: ${page.links.length} link${page.links.length === 1 ? "" : "s"}, ${fresh.length} new${dupes ? `, ${dupes} already seen` : ""}`,
            "ok",
          );
        }
      }
      return { frontier, seen, status, current: url, log: log.slice(0, 6), downloads };
    });
  }

  useEffect(() => {
    if (!auto) return undefined;
    if (done) {
      setAuto(false);
      return undefined;
    }
    const id = setTimeout(step, 1100);
    return () => clearTimeout(id);
  }, [auto, s, done]);

  return (
    <WidgetFrame
      title="Breadth-first crawl"
      tag="Simulation"
      hint="Each step takes the next URL off the frontier, downloads and parses it, and adds only links it hasn't seen."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={step} disabled={done}>Crawl next URL</button>
          <button type="button" className={`btn btn-ghost${auto ? " is-on" : ""}`} onClick={() => setAuto((a) => !a)} disabled={done} aria-pressed={auto}>
            {auto ? "Pause" : "Auto-crawl"}
          </button>
          <button type="button" className="btn btn-text" onClick={() => { setAuto(false); setS(initial()); }}>Reset</button>
        </>
      }
    >
      <div className="crawl-grid">
        <svg viewBox="0 0 610 300" className="crawl-svg" role="img" aria-label="Web graph being crawled">
          {Object.entries(pages).flatMap(([url, p]) =>
            p.links.map((l) => {
              const q = pages[l];
              const active = s.current === url;
              return <line key={`${url}>${l}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={`crawl-edge${active ? " is-active" : ""}`} />;
            }),
          )}
          {Object.entries(pages).map(([url, p]) => {
            const st = s.status[url] ?? "unseen";
            return (
              <g key={url} transform={`translate(${p.x} ${p.y})`}>
                {s.current === url && (
                  <motion.circle key={`${url}-${s.downloads}`} r="16" className="crawl-ring" initial={{ r: 16, opacity: 0.8 }} animate={{ r: 30, opacity: 0 }} transition={{ duration: 0.9 }} />
                )}
                <circle r="15" className={`crawl-node is-${st}${s.current === url ? " is-current" : ""}`} />
                <text y="31" textAnchor="middle" className="crawl-label">{url}</text>
              </g>
            );
          })}
        </svg>
        <div className="crawl-side">
          <span className="crawl-heading">URL frontier (FIFO)</span>
          <ol className="crawl-queue">
            <AnimatePresence initial={false}>
              {s.frontier.map((u) => (
                <motion.li key={u} layout initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
                  {u}
                </motion.li>
              ))}
            </AnimatePresence>
            {done && <li className="crawl-empty">Frontier empty. Crawl finished.</li>}
          </ol>
          <div className="crawl-stats">
            <span><b>{s.seen.size}</b> URLs seen</span>
            <span><b>{s.downloads}</b> downloads</span>
          </div>
          <ul className="crawl-log" aria-live="polite">
            {s.log.map((entry) => (
              <li key={entry.id} className={`is-${entry.tone}`}>{entry.text}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="crawl-legend" aria-hidden="true">
        <span className="is-unseen">Unseen</span>
        <span className="is-queued">In frontier</span>
        <span className="is-done">Crawled</span>
        <span className="is-dup">Duplicate content</span>
        <span className="is-blocked">Blocked by robots.txt</span>
      </div>
    </WidgetFrame>
  );
}
