import { useState } from "react";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

const EDGES = ["Europe", "Americas", "Asia"];
const OBJECTS = ["home.html", "app.js", "logo.svg", "hero.avif", "video-1.mp4", "font.woff2", "promo.png", "faq.html"];
const TONES = ["blue", "violet", "green", "amber", "rose", "ink", "blue", "violet"];
// Zipf-like popularity: a few objects get most requests.
const WEIGHTS = OBJECTS.map((_, i) => 1 / (i + 1));
const SUM = WEIGHTS.reduce((a, b) => a + b, 0);
const LAT = { edge: 15, shield: 60, origin: 180 };
const HISTORY = 60;

function pickObject() {
  let x = Math.random() * SUM;
  for (let i = 0; i < OBJECTS.length; i += 1) {
    x -= WEIGHTS[i];
    if (x <= 0) return i;
  }
  return OBJECTS.length - 1;
}

const fresh = () => ({
  t: 0,
  edges: EDGES.map(() => ({})), // object index -> expiry time (seconds)
  shield: {},
  hits: 0,
  total: 0,
  latency: 0,
  origin: [],
});

export default function CdnCacheSim() {
  const [ttl, setTtl] = useState(30);
  const [shieldOn, setShieldOn] = useState(true);
  const [rate, setRate] = useState(12);
  const [s, setS] = useState(fresh);
  const [playing, setPlaying] = useState(true);

  const ref = useTicker(() => {
    const t = s.t + 1; // one tick = one simulated second
    const edges = s.edges.map((c) => ({ ...c }));
    const shield = { ...s.shield };
    let { hits, total, latency } = s;
    let originNow = 0;
    for (let k = 0; k < rate; k += 1) {
      const e = Math.floor(Math.random() * EDGES.length);
      const o = pickObject();
      total += 1;
      if (edges[e][o] > t) {
        hits += 1;
        latency += LAT.edge;
        continue;
      }
      if (shieldOn && shield[o] > t) {
        latency += LAT.shield;
      } else {
        originNow += 1;
        latency += LAT.origin;
        if (shieldOn) shield[o] = t + ttl;
      }
      edges[e][o] = t + ttl;
    }
    const origin = [...s.origin, originNow].slice(-HISTORY);
    setS({ ...s, t, edges, shield, hits, total, latency, origin });
  }, 300, playing);

  const hitRatio = s.total ? s.hits / s.total : 0;
  const avgLatency = s.total ? s.latency / s.total : 0;
  const recent = s.origin.slice(-10);
  const originRate = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  const peak = Math.max(rate, ...s.origin);

  function purge() {
    setS((cur) => ({ ...cur, edges: EDGES.map(() => ({})), shield: {} }));
  }

  return (
    <WidgetFrame
      title="CDN caching: TTLs, shields and purges"
      tag="Simulation"
      hint="Users in three regions request eight objects; a few are far more popular than the rest. Each tick is one second. Tune the TTL, toggle the origin shield, and purge to see what reaches the origin."
      actions={
        <>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>{playing ? "Pause" : "Play"}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={purge}>Purge everything</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => setS(fresh())}>Reset stats</button>
          <label className="net-check">
            <input type="checkbox" checked={shieldOn} onChange={(e) => setShieldOn(e.target.checked)} /> Origin shield
          </label>
        </>
      }
    >
      <div className="net-controls">
        <Slider label="Cache TTL" min={2} max={120} value={ttl} onChange={setTtl} format={(v) => `${v} s`} />
        <Slider label="Requests per second" min={2} max={40} value={rate} onChange={setRate} />
      </div>
      <div ref={ref} className="cdn-board">
        <div className="cdn-edges">
          {EDGES.map((name, e) => (
            <div key={name} className="cdn-edge">
              <strong>{name} edge</strong>
              <div className="cdn-objs">
                {OBJECTS.map((obj, o) => {
                  const exp = s.edges[e][o];
                  const left = exp ? exp - s.t : 0;
                  return (
                    <span key={obj} className={`cdn-obj tone-${TONES[o]}${left > 0 ? " is-cached" : ""}`} style={{ "--fill": left > 0 ? Math.min(1, left / ttl) : 0 }} title={left > 0 ? `${obj}: ${left}s left` : `${obj}: not cached`}>
                      {obj.split(".")[0]}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className={`cdn-shield${shieldOn ? "" : " is-off"}`}>
          <strong>Origin shield</strong>
          <span>{shieldOn ? `${Object.values(s.shield).filter((x) => x > s.t).length} objects cached` : "off: edges go straight to origin"}</span>
        </div>
        <div className="cdn-origin">
          <strong>Origin</strong>
          <svg viewBox={`0 0 ${HISTORY * 5} 60`} className="cdn-spark" role="img" aria-label={`Origin requests per second, recently about ${originRate.toFixed(1)}`}>
            <line x1="0" y1="59.5" x2={HISTORY * 5} y2="59.5" className="cdn-spark-base" />
            {s.origin.map((v, k) => (
              <rect key={k} x={k * 5} y={60 - (v / peak) * 56} width="4" height={(v / peak) * 56} />
            ))}
          </svg>
          <span>{originRate.toFixed(1)} req/s reach the origin</span>
        </div>
      </div>
      <dl className="net-kv">
        <div><dt>Edge hit ratio</dt><dd>{(hitRatio * 100).toFixed(1)}%</dd></div>
        <div><dt>Average latency</dt><dd>{Math.round(avgLatency)} ms</dd></div>
        <div><dt>Origin offload</dt><dd>{rate ? `${Math.max(0, (1 - originRate / rate) * 100).toFixed(0)}%` : "—"}</dd></div>
      </dl>
      <p className="net-note">Edge hit ≈ {LAT.edge} ms, shield hit ≈ {LAT.shield} ms, origin ≈ {LAT.origin} ms. Longer TTLs raise the hit ratio but serve stale content longer; a purge empties every cache at once, so watch the origin spike. Versioned URLs avoid purges entirely.</p>
    </WidgetFrame>
  );
}
