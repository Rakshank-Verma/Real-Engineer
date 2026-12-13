import { useEffect, useReducer, useState } from "react";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

const WINDOW = 10; // tumbling window size, seconds
const SPAN = 60; // seconds of event time on screen
const W = 600;
const H = 170;

const initial = { now: 0, seq: 0, maxEvent: 0, events: [], emitted: {}, counted: 0, late: 0 };

function windowOf(t) {
  return Math.floor(t / WINDOW) * WINDOW;
}

// Add arriving events, advance the watermark, and close every window the watermark has passed.
function reducer(state, action) {
  if (action.type === "reset") return initial;
  let { now, seq, maxEvent, events, emitted, counted, late } = state;
  const lateness = action.lateness;
  if (action.type === "tick") now += 1;
  const arriving = action.delays.map((d) => ({ t: Math.max(0, now - d), arrived: now }));
  const added = [];
  emitted = { ...emitted };
  for (const e of arriving) {
    seq += 1;
    const w = windowOf(e.t);
    const isLate = emitted[w] != null;
    if (isLate) late += 1;
    added.push({ ...e, id: seq, w, status: isLate ? "late" : "pending" });
    maxEvent = Math.max(maxEvent, e.t);
  }
  events = [...events, ...added];
  const watermark = maxEvent - lateness;
  const open = [...new Set(events.filter((e) => e.status === "pending").map((e) => e.w))];
  for (const w of open) {
    if (watermark >= w + WINDOW) {
      const count = events.filter((e) => e.w === w && e.status === "pending").length;
      emitted[w] = { count, at: now };
      counted += count;
    }
  }
  events = events.map((e) => (e.status === "pending" && emitted[e.w] ? { ...e, status: "counted" } : e)).filter((e) => e.t > now - SPAN - WINDOW);
  return { now, seq, maxEvent, events, emitted, counted, late };
}

function randomDelays() {
  const n = Math.random() < 0.3 ? 0 : 1 + Math.floor(Math.random() * 2);
  return Array.from({ length: n }, () => {
    const r = Math.random();
    if (r < 0.75) return Math.random() * 2;
    if (r < 0.93) return 3 + Math.random() * 6;
    return 10 + Math.random() * 14;
  }).map((d) => d + Math.random() * 0.9);
}

export default function ClickWindowSim() {
  const [s, dispatch] = useReducer(reducer, initial);
  const [lateness, setLateness] = useState(4);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => dispatch({ type: "tick", delays: randomDelays(), lateness }), 550);
    return () => clearInterval(id);
  }, [playing, lateness]);

  const watermark = Math.max(0, s.maxEvent - lateness);
  const start = Math.max(0, s.now - SPAN + 6);
  const x = (t) => ((t - start) / SPAN) * W;
  const windows = [];
  for (let w = windowOf(start); w <= s.now + WINDOW; w += WINDOW) windows.push(w);
  const delays = Object.entries(s.emitted).map(([w, r]) => r.at - (Number(w) + WINDOW));
  const avgDelay = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : 0;
  const lateShare = s.counted + s.late ? (s.late / (s.counted + s.late)) * 100 : 0;

  function reset() {
    setPlaying(false);
    dispatch({ type: "reset" });
  }

  return (
    <WidgetFrame
      title="Tumbling windows and watermarks"
      tag="Simulation"
      hint="Clicks are placed by when they happened (event time), but some reach the aggregator late. A window is counted and closed once the watermark passes its end. Trade lateness tolerance against how quickly results appear."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Start the stream"}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: "add", delays: [0], lateness })}>On-time click</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: "add", delays: [12], lateness })}>Click 12 s late</button>
          <button type="button" className="btn btn-text btn-sm" onClick={reset}>Reset</button>
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="win-chart" role="img" aria-label={`Event timeline. Watermark at ${watermark.toFixed(0)} seconds.`}>
        {windows.map((w) => {
          const r = s.emitted[w];
          const pendingCount = s.events.filter((e) => e.w === w && e.status === "pending").length;
          return (
            <g key={w}>
              <rect x={x(w)} width={(WINDOW / SPAN) * W} y="18" height={H - 46} className={`win-col${r ? " is-closed" : ""}`} />
              <text x={x(w) + 5} y="13" className="win-label">{w}–{w + WINDOW}s</text>
              <text x={x(w) + (WINDOW / SPAN) * W / 2} y={H - 12} textAnchor="middle" className={`win-count${r ? " is-closed" : ""}`}>
                {r ? `${r.count} ✓` : pendingCount ? `${pendingCount}…` : ""}
              </text>
            </g>
          );
        })}
        {s.events.map((e) => (
          <circle key={e.id} cx={x(e.t)} cy={30 + ((e.id * 37) % (H - 72))} r="4.5" className={`win-event is-${e.status}`} />
        ))}
        <line x1={x(watermark)} x2={x(watermark)} y1="16" y2={H - 26} className="win-watermark" />
        <text x={x(watermark) - 4} y={H - 30} textAnchor="end" className="win-wm-label">watermark</text>
        <line x1={x(s.now)} x2={x(s.now)} y1="16" y2={H - 26} className="win-now" />
        <text x={x(s.now) + 4} y={H - 30} className="win-now-label">now</text>
      </svg>
      <div className="win-controls">
        <Slider label="Allowed lateness (watermark delay)" min={0} max={15} value={lateness} onChange={setLateness} format={(v) => `${v} s`} />
        <div className="win-stats">
          <div><span>Counted</span><strong>{s.counted}</strong></div>
          <div className={lateShare > 5 ? "is-bad" : undefined}><span>Dropped as late</span><strong>{s.late} <small>({lateShare.toFixed(0)}%)</small></strong></div>
          <div><span>Result delay</span><strong>{avgDelay.toFixed(1)} s</strong></div>
        </div>
      </div>
      <ul className="win-legend">
        <li className="is-pending">waiting in an open window</li>
        <li className="is-counted">counted in a closed window</li>
        <li className="is-late">arrived after its window closed</li>
      </ul>
    </WidgetFrame>
  );
}
