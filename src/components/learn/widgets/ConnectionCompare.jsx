import { useEffect, useRef, useState } from "react";
import WidgetFrame from "./WidgetFrame.jsx";
import usePrefersReducedMotion from "../../../hooks/usePrefersReducedMotion.js";

const T = 12; // seconds shown
const MESSAGES = [2.2, 5.1, 9.4]; // when a new message reaches the server
const W = 600;
const X0 = 70;
const x = (t) => X0 + (t / T) * (W - X0 - 20);

// Each lane: arrows between client (top) and server (bottom), plus held requests.
const lanes = [
  {
    id: "poll",
    title: "Short polling",
    sub: "Ask every 3s, even when there's nothing new",
    arrows: [0, 3, 6, 9, 12].flatMap((t) => [
      { from: "c", t, dur: 0.15 },
      { from: "s", t: t + 0.2, dur: 0.15, data: MESSAGES.some((m) => m > t - 3 && m <= t) },
    ]),
    holds: [],
    stats: { requests: 5, delay: "≈ 1.4s avg delay", waste: "2 empty replies" },
  },
  {
    id: "long",
    title: "Long polling",
    sub: "Server holds the request until data or timeout",
    arrows: [
      { from: "c", t: 0, dur: 0.15 },
      { from: "s", t: 2.2, dur: 0.15, data: true },
      { from: "c", t: 2.45, dur: 0.15 },
      { from: "s", t: 5.1, dur: 0.15, data: true },
      { from: "c", t: 5.35, dur: 0.15 },
      { from: "s", t: 9.0, dur: 0.15, data: false },
      { from: "c", t: 9.2, dur: 0.15 },
      { from: "s", t: 9.4, dur: 0.15, data: true },
      { from: "c", t: 9.65, dur: 0.15 },
    ],
    holds: [[0.15, 2.2], [2.6, 5.1], [5.5, 9.0], [9.35, 9.4], [9.8, 12]],
    stats: { requests: 5, delay: "≈ 0s delay", waste: "1 timeout" },
  },
  {
    id: "ws",
    title: "WebSocket",
    sub: "One upgraded connection, both sides can send",
    arrows: [
      { from: "c", t: 0, dur: 0.15, label: "upgrade" },
      { from: "s", t: 0.25, dur: 0.15 },
      { from: "s", t: 2.2, dur: 0.15, data: true },
      { from: "s", t: 5.1, dur: 0.15, data: true },
      { from: "c", t: 7, dur: 0.15, data: true, label: "send" },
      { from: "s", t: 9.4, dur: 0.15, data: true },
    ],
    holds: [[0.4, 12]],
    connection: true,
    stats: { requests: 1, delay: "≈ 0s delay", waste: "0 wasted calls" },
  },
];

export default function ConnectionCompare() {
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(reduced ? T : 0);
  const [playing, setPlaying] = useState(!reduced);
  const ref = useRef(null);
  const visible = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const ob = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      if (!visible.current) return;
      setT((v) => (v >= T + 1.5 ? 0 : v + 0.05));
    }, 50);
    return () => clearInterval(id);
  }, [playing]);

  const now = Math.min(t, T);

  return (
    <WidgetFrame
      title="Polling vs long polling vs WebSocket"
      tag="Animation"
      hint="The same three messages reach the server at the moments marked ◆. Watch how quickly each approach gets them to the client, and how many requests it spends."
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>{playing ? "Pause" : "Play"}</button>
          <button type="button" className="btn btn-text" onClick={() => setT(0)}>Restart</button>
        </>
      }
    >
      <div ref={ref} className="conn-lanes">
        {lanes.map((lane) => (
          <div className="conn-lane" key={lane.id}>
            <div className="conn-lane-head">
              <div>
                <strong>{lane.title}</strong>
                <span>{lane.sub}</span>
              </div>
              <div className="conn-stats">
                <span><b>{lane.stats.requests}</b> request{lane.stats.requests > 1 ? "s" : ""}</span>
                <span>{lane.stats.delay}</span>
                <span>{lane.stats.waste}</span>
              </div>
            </div>
            <svg viewBox={`0 0 ${W} 96`} className="conn-svg" aria-hidden="true">
              <text x="8" y="24" className="conn-axis">Client</text>
              <text x="8" y="80" className="conn-axis">Server</text>
              <line x1={X0} x2={W - 20} y1="20" y2="20" className="conn-rail" />
              <line x1={X0} x2={W - 20} y1="76" y2="76" className="conn-rail" />
              {lane.holds.map(([a, b]) =>
                now > a ? (
                  <rect
                    key={a}
                    x={x(a)}
                    y={lane.connection ? 44 : 71}
                    width={Math.max(0, x(Math.min(b, now)) - x(a))}
                    height={lane.connection ? 8 : 10}
                    rx="4"
                    className={lane.connection ? "conn-socket" : "conn-hold"}
                  />
                ) : null,
              )}
              {MESSAGES.map((m) => (
                <path key={m} d={`M${x(m)},82 l5,6 l-5,6 l-5,-6Z`} className={`conn-msg${now >= m ? " is-in" : ""}`} />
              ))}
              {lane.arrows.map((a, i) => {
                if (now < a.t) return null;
                const p = Math.min(1, (now - a.t) / a.dur);
                const y1 = a.from === "c" ? 22 : 74;
                const y2 = a.from === "c" ? 74 : 22;
                const x1 = x(a.t);
                const x2 = x(a.t + a.dur);
                return (
                  <g key={i}>
                    <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} className={`conn-arrow${a.data ? " has-data" : ""}${a.from === "s" ? " is-down" : ""}`} />
                    {a.label && <text x={x1 + 6} y={a.from === "c" ? 40 : 60} className="conn-label">{a.label}</text>}
                  </g>
                );
              })}
              <line x1={x(now)} x2={x(now)} y1="8" y2="92" className="conn-playhead" />
            </svg>
          </div>
        ))}
      </div>
    </WidgetFrame>
  );
}
