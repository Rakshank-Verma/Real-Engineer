import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

const VIEW = 12; // seconds of history on the timeline
const WINDOW = 4; // seconds, for the window-based algorithms

const algorithms = [
  { value: "token", label: "Token bucket" },
  { value: "leak", label: "Leaking bucket" },
  { value: "fixed", label: "Fixed window" },
  { value: "sliding", label: "Sliding log" },
  { value: "counter", label: "Sliding counter" },
];

const notes = {
  token:
    "Tokens drip into the bucket at a steady rate up to its capacity. Each request spends one token; with none left, it is rejected. Short bursts are allowed up to the bucket size.",
  leak:
    "Requests wait in a FIFO queue that drains at a fixed rate. A burst fills the queue and later requests are dropped, but the servers behind it always see the same smooth rate.",
  fixed:
    "Time is cut into fixed windows with a counter each. Try a burst just before a window ends and another just after: twice the limit gets through in a short span.",
  sliding:
    "Every request's timestamp is logged. A request is allowed only if the log holds no more than the limit within the last window. Accurate, but it stores a timestamp per request, including rejected ones.",
  counter:
    "Only two counters are kept: this window and the previous one. The rolling count is estimated as current + previous × the share of the previous window still inside the rolling window.",
};

export default function RateLimiterSim({ initial = "token" }) {
  const [algo, setAlgo] = useState(initial);
  const [capacity, setCapacity] = useState(4);
  const [rate, setRate] = useState(1);
  const [steady, setSteady] = useState(false);
  const [, force] = useState(0);
  const fresh = () => ({ start: performance.now(), tokens: capacity, last: 0, level: 0, windowId: 0, count: 0, prev: 0, log: [], history: [] });
  const sim = useRef(fresh());

  const now = () => (performance.now() - sim.current.start) / 1000;

  function refill(t) {
    const s = sim.current;
    s.tokens = Math.min(capacity, s.tokens + (t - s.last) * rate);
    s.last = t;
  }

  // Leaking bucket: the queue drains continuously at `rate` requests per second.
  function drain(t) {
    const s = sim.current;
    s.level = Math.max(0, s.level - (t - s.last) * rate);
    s.last = t;
  }

  // Sliding window counter: roll the current count into `prev` when a new window starts.
  function roll(t) {
    const s = sim.current;
    const id = Math.floor(t / WINDOW);
    if (id !== s.windowId) {
      s.prev = id === s.windowId + 1 ? s.count : 0;
      s.windowId = id;
      s.count = 0;
    }
  }

  function reset() {
    sim.current = fresh();
    force((x) => x + 1);
  }

  function request() {
    const t = now();
    const s = sim.current;
    let ok = false;
    if (algo === "token") {
      refill(t);
      if (s.tokens >= 1) {
        s.tokens -= 1;
        ok = true;
      }
    } else if (algo === "fixed") {
      const id = Math.floor(t / WINDOW);
      if (id !== s.windowId) {
        s.windowId = id;
        s.count = 0;
      }
      if (s.count < capacity) {
        s.count += 1;
        ok = true;
      }
    } else if (algo === "leak") {
      drain(t);
      if (s.level + 1 <= capacity + 1e-9) {
        s.level += 1;
        ok = true;
      }
    } else if (algo === "counter") {
      roll(t);
      const overlap = 1 - (t % WINDOW) / WINDOW;
      if (Math.floor(s.count + s.prev * overlap) < capacity) {
        s.count += 1;
        ok = true;
      }
    } else {
      s.log = s.log.filter((ts) => ts > t - WINDOW);
      s.log.push(t);
      ok = s.log.length <= capacity;
    }
    s.history.push({ t, ok, id: `${t}-${Math.random()}` });
    s.history = s.history.filter((h) => h.t > t - VIEW - 1);
    force((x) => x + 1);
  }

  function burst() {
    for (let i = 0; i < 6; i += 1) setTimeout(request, i * 110);
  }

  // Re-render ~10 times a second so the timeline scrolls and tokens refill.
  useEffect(() => {
    const id = setInterval(() => {
      if (algo === "token") refill(now());
      if (algo === "leak") drain(now());
      if (algo === "counter") roll(now());
      force((x) => x + 1);
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [algo, capacity, rate]);

  useEffect(() => {
    if (!steady) return undefined;
    const id = setInterval(request, 650);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steady, algo, capacity, rate]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reset, [algo]);

  const t = now();
  const s = sim.current;
  const accepted = s.history.filter((h) => h.ok).length;
  const rejected = s.history.length - accepted;
  const windowProgress = (t % WINDOW) / WINDOW;
  const windowCount = Math.floor(t / WINDOW) === s.windowId ? s.count : 0;
  const slidingCount = s.log.filter((ts) => ts > t - WINDOW).length;
  const overlapNow = 1 - windowProgress;
  const estimate = s.count + s.prev * overlapNow;
  const x = (time) => `${((time - (t - VIEW)) / VIEW) * 100}%`;

  const boundaries = [];
  for (let b = Math.ceil((t - VIEW) / WINDOW) * WINDOW; b <= t; b += WINDOW) boundaries.push(b);

  return (
    <WidgetFrame
      title="Rate limiter simulator"
      tag="Simulation"
      hint={notes[algo]}
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={request}>Send request</button>
          <button type="button" className="btn btn-ghost" onClick={burst}>Burst ×6</button>
          <button type="button" className={`btn btn-ghost${steady ? " is-on" : ""}`} onClick={() => setSteady((v) => !v)} aria-pressed={steady}>
            {steady ? "Stop traffic" : "Steady traffic"}
          </button>
          <button type="button" className="btn btn-text" onClick={reset}>Reset</button>
        </>
      }
    >
      <Segmented label="Algorithm" options={algorithms} value={algo} onChange={setAlgo} />

      <div className="rl-grid">
        <div className="rl-state">
          {algo === "token" && (
            <>
              <span className="rl-state-label">Bucket · {s.tokens.toFixed(1)} / {capacity} tokens</span>
              <div className="bucket">
                {Array.from({ length: capacity }, (_, i) => {
                  const fill = Math.max(0, Math.min(1, s.tokens - i));
                  return (
                    <span className="bucket-slot" key={i}>
                      <motion.span className="bucket-token" animate={{ scale: fill >= 1 ? 1 : fill * 0.7, opacity: fill >= 1 ? 1 : 0.35 + fill * 0.4 }} transition={{ duration: 0.15 }} />
                    </span>
                  );
                })}
              </div>
              <span className="rl-sub">Refills {rate} token{rate === 1 ? "" : "s"}/s</span>
            </>
          )}
          {algo === "leak" && (
            <>
              <span className="rl-state-label">Queue · {Math.ceil(s.level - 1e-9)} / {capacity} waiting</span>
              <div className="bucket is-queue">
                {Array.from({ length: capacity }, (_, i) => {
                  const fill = Math.max(0, Math.min(1, s.level - i));
                  return (
                    <span className="bucket-slot" key={i}>
                      <motion.span className="bucket-token" animate={{ scale: fill > 0 ? 0.55 + fill * 0.45 : 0, opacity: fill > 0 ? 0.45 + fill * 0.55 : 0 }} transition={{ duration: 0.15 }} />
                    </span>
                  );
                })}
              </div>
              <span className="rl-sub">Drains {rate} request{rate === 1 ? "" : "s"}/s to the servers, oldest first</span>
            </>
          )}
          {algo === "counter" && (
            <>
              <span className="rl-state-label">
                Estimate · {s.count} + {s.prev} × {overlapNow.toFixed(2)} = {estimate.toFixed(1)} / {capacity}
              </span>
              <div className="rl-meter is-count"><span style={{ width: `${Math.min(1, estimate / capacity) * 100}%` }} /></div>
              <span className="rl-sub">This window: {s.count} · previous window: {s.prev} · {Math.round(windowProgress * 100)}% into the window</span>
            </>
          )}
          {algo === "fixed" && (
            <>
              <span className="rl-state-label">Current window · {windowCount} / {capacity}</span>
              <div className="rl-meter"><span style={{ width: `${windowProgress * 100}%` }} /></div>
              <span className="rl-sub">Counter resets every {WINDOW}s</span>
            </>
          )}
          {algo === "sliding" && (
            <>
              <span className="rl-state-label">Log in last {WINDOW}s · {slidingCount} / {capacity}</span>
              <div className="rl-meter is-count"><span style={{ width: `${Math.min(1, slidingCount / capacity) * 100}%` }} /></div>
              <span className="rl-sub">Old timestamps fall out as the window slides</span>
            </>
          )}
        </div>
        <div className="rl-controls">
          <Slider label={algo === "token" ? "Bucket size" : algo === "leak" ? "Queue size" : "Limit per window"} min={1} max={8} value={capacity} onChange={(v) => { setCapacity(v); sim.current.tokens = Math.min(sim.current.tokens, v); }} />
          {(algo === "token" || algo === "leak") && (
            <Slider label={algo === "token" ? "Refill rate" : "Outflow rate"} min={0.5} max={4} step={0.5} value={rate} onChange={setRate} format={(v) => `${v}/s`} />
          )}
          <div className="rl-tally">
            <span className="ok">{accepted} allowed</span>
            <span className="bad">{rejected} rejected (429)</span>
          </div>
        </div>
      </div>

      <div className="rl-timeline" aria-label="Recent requests timeline">
        {(algo === "fixed" || algo === "counter") && boundaries.map((b) => <span key={b} className="rl-boundary" style={{ left: x(b) }} />)}
        {(algo === "sliding" || algo === "counter") && <span className="rl-window" style={{ left: x(t - WINDOW), width: `${(WINDOW / VIEW) * 100}%` }} />}
        <AnimatePresence>
          {s.history.map((h) => (
            <motion.span
              key={h.id}
              className={`rl-dot ${h.ok ? "ok" : "bad"}`}
              style={{ left: x(h.t) }}
              initial={{ scale: 0, y: -14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 24 }}
            />
          ))}
        </AnimatePresence>
        <span className="rl-now">now</span>
      </div>
    </WidgetFrame>
  );
}
