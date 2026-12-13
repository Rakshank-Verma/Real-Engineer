import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

const SIZE = 360;
const AREA_MILES = 20; // the map spans 20 miles
const ME = { x: 0.5, y: 0.5 };

const START = [
  { id: "ana", name: "Ana", x: 0.58, y: 0.44, dx: 0.012, dy: 0.008 },
  { id: "ben", name: "Ben", x: 0.32, y: 0.66, dx: -0.01, dy: 0.012 },
  { id: "chen", name: "Chen", x: 0.82, y: 0.22, dx: -0.014, dy: 0.01 },
  { id: "dev", name: "Dev", x: 0.2, y: 0.2, dx: 0.01, dy: 0.014 },
  { id: "eli", name: "Eli", x: 0.66, y: 0.8, dx: 0.012, dy: -0.012 },
  { id: "fay", name: "Fay", x: 0.45, y: 0.3, dx: -0.009, dy: -0.01 },
].map((f) => ({ ...f, online: true }));

const miles = (f) => Math.hypot(f.x - ME.x, f.y - ME.y) * AREA_MILES;

function step(friends) {
  return friends.map((f) => {
    if (!f.online) return f;
    let { x, y, dx, dy } = f;
    // Drift a little, and bounce off the edges of the map.
    dx += (Math.random() - 0.5) * 0.008;
    dy += (Math.random() - 0.5) * 0.008;
    dx = Math.max(-0.02, Math.min(0.02, dx));
    dy = Math.max(-0.02, Math.min(0.02, dy));
    x += dx;
    y += dy;
    if (x < 0.04 || x > 0.96) dx = -dx;
    if (y < 0.04 || y > 0.96) dy = -dy;
    return { ...f, x: Math.max(0.04, Math.min(0.96, x)), y: Math.max(0.04, Math.min(0.96, y)), dx, dy };
  });
}

export default function NearbyFriendsSim() {
  const [friends, setFriends] = useState(START);
  const [radius, setRadius] = useState(5);
  const [playing, setPlaying] = useState(false);
  const [tick, setTick] = useState(0);
  const [stats, setStats] = useState({ published: 0, delivered: 0, dropped: 0 });
  const radiusRef = useRef(radius);
  const friendsRef = useRef(friends);
  radiusRef.current = radius;
  friendsRef.current = friends;

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      const next = step(friendsRef.current);
      const online = next.filter((f) => f.online);
      const near = online.filter((f) => miles(f) <= radiusRef.current).length;
      friendsRef.current = next;
      setFriends(next);
      setStats((s) => ({ published: s.published + online.length, delivered: s.delivered + near, dropped: s.dropped + online.length - near }));
      setTick((t) => t + 1);
    }, 1100);
    return () => clearInterval(id);
  }, [playing]);

  function toggle(id) {
    setFriends((prev) => prev.map((f) => (f.id === id ? { ...f, online: !f.online } : f)));
  }

  function reset() {
    setPlaying(false);
    setFriends(START);
    setStats({ published: 0, delivered: 0, dropped: 0 });
  }

  const nearby = friends.filter((f) => f.online && miles(f) <= radius).sort((a, b) => miles(a) - miles(b));

  return (
    <WidgetFrame
      title="Location fan-out through pub/sub"
      tag="Simulation"
      hint="Each friend's app publishes a location update to their own channel every few seconds. Your WebSocket server is subscribed to all your friends' channels, computes the distance, and forwards only updates from friends inside your radius."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Start moving"}</button>
          <button type="button" className="btn btn-text" onClick={reset}>Reset</button>
        </>
      }
    >
      <div className="nf-grid">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="nf-map" role="img" aria-label={`Map with ${nearby.length} friends within ${radius} miles`}>
          <rect width={SIZE} height={SIZE} className="nf-bg" />
          {[0.25, 0.5, 0.75].map((v) => (
            <g key={v}>
              <line x1={v * SIZE} x2={v * SIZE} y1="0" y2={SIZE} className="nf-road" />
              <line y1={v * SIZE} y2={v * SIZE} x1="0" x2={SIZE} className="nf-road" />
            </g>
          ))}
          <motion.circle cx={ME.x * SIZE} cy={ME.y * SIZE} animate={{ r: (radius / AREA_MILES) * SIZE }} className="nf-radius" />
          {friends.map((f) => {
            const near = f.online && miles(f) <= radius;
            return (
              <motion.g key={f.id} animate={{ x: f.x * SIZE, y: f.y * SIZE }} transition={{ duration: 1, ease: "linear" }} className={`nf-friend${near ? " is-near" : ""}${f.online ? "" : " is-off"}`}>
                {f.online && playing && (
                  <motion.circle key={tick} r="6" className="nf-ping" initial={{ r: 6, opacity: 0.7 }} animate={{ r: 18, opacity: 0 }} transition={{ duration: 0.8 }} />
                )}
                <circle r="6" />
                <text y="-11" textAnchor="middle">{f.name}</text>
              </motion.g>
            );
          })}
          <g transform={`translate(${ME.x * SIZE} ${ME.y * SIZE})`} className="nf-me">
            <circle r="8" />
            <text y="22" textAnchor="middle">You</text>
          </g>
        </svg>

        <div className="nf-side">
          <Slider label="Nearby radius" min={1} max={10} value={radius} onChange={setRadius} format={(v) => `${v} miles`} />
          <div className="nf-channels" role="group" aria-label="Friends' channels">
            {friends.map((f) => {
              const d = miles(f);
              const near = f.online && d <= radius;
              return (
                <button type="button" key={f.id} className={`nf-channel${near ? " is-near" : ""}${f.online ? "" : " is-off"}`} onClick={() => toggle(f.id)} aria-pressed={!f.online}>
                  <span className="nf-chan-name">channel:{f.id}</span>
                  <span className="nf-chan-state">{!f.online ? "offline · unsubscribed" : near ? `${d.toFixed(1)} mi · forwarded` : `${d.toFixed(1)} mi · dropped`}</span>
                </button>
              );
            })}
          </div>
          <div className="nf-stats">
            <div><span>Published</span><strong>{stats.published}</strong></div>
            <div><span>Forwarded to you</span><strong>{stats.delivered}</strong></div>
            <div><span>Filtered out</span><strong>{stats.dropped}</strong></div>
          </div>
        </div>
      </div>
      <div className="nf-list" aria-live="polite">
        <strong>Nearby now:</strong>
        <AnimatePresence initial={false}>
          {nearby.length === 0 && <motion.span key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="nf-none">nobody within {radius} miles</motion.span>}
          {nearby.map((f) => (
            <motion.span key={f.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="nf-pill">
              {f.name} · {miles(f).toFixed(1)} mi
            </motion.span>
          ))}
        </AnimatePresence>
        <span className="nf-tip">Click a channel to take that friend offline.</span>
      </div>
    </WidgetFrame>
  );
}
