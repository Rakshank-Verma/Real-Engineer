import { useMemo, useState } from "react";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

const TICKS = 60;
const DEMAND = 60; // new requests per tick
const CAPACITY = 100; // requests the server can handle per tick
const OUTAGE = [8, 14]; // the server fails everything in [start, end)
const MAX_ATTEMPTS = 6;

const STRATEGIES = [
  { value: "immediate", label: "Immediate retry", delay: () => 1 },
  { value: "fixed", label: "Fixed 2-tick delay", delay: () => 2 },
  { value: "exp", label: "Exponential backoff", delay: (n) => 2 ** n },
  { value: "jitter", label: "Exponential + jitter", delay: (n, rnd) => 1 + Math.floor(rnd() * 2 ** (n + 1)) },
];

// Small deterministic PRNG so every run of a strategy looks the same.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Requests are tracked in buckets by attempt number. When load exceeds capacity, the same
// fraction of every bucket fails.
function simulate(strategy) {
  const rnd = mulberry32(7);
  const scheduled = Array.from({ length: TICKS + 64 }, () => new Map()); // tick -> attempt -> count
  const rows = [];
  let gaveUp = 0;
  let sent = 0;
  for (let t = 0; t < TICKS; t += 1) {
    const buckets = scheduled[t];
    buckets.set(0, (buckets.get(0) ?? 0) + DEMAND);
    const load = [...buckets.values()].reduce((a, b) => a + b, 0);
    sent += load;
    const outage = t >= OUTAGE[0] && t < OUTAGE[1];
    // Overloaded servers thrash (queues, timeouts, wasted work), so useful throughput falls below capacity.
    const goodput = load <= CAPACITY ? load : CAPACITY * Math.max(0.4, 1 - 0.3 * (load / CAPACITY - 1));
    const okShare = outage ? 0 : goodput / load;
    let failed = 0;
    for (const [attempt, count] of buckets) {
      const fails = Math.round(count * (1 - okShare));
      failed += fails;
      if (fails === 0) continue;
      if (attempt + 1 >= MAX_ATTEMPTS) {
        gaveUp += fails;
        continue;
      }
      // Spread this bucket's retries individually so jitter really spreads them.
      if (strategy.value === "jitter") {
        for (let k = 0; k < fails; k += 1) {
          const at = t + strategy.delay(attempt, rnd);
          scheduled[at].set(attempt + 1, (scheduled[at].get(attempt + 1) ?? 0) + 1);
        }
      } else {
        const at = t + strategy.delay(attempt, rnd);
        scheduled[at].set(attempt + 1, (scheduled[at].get(attempt + 1) ?? 0) + fails);
      }
    }
    const retries = load - DEMAND;
    rows.push({ t, load, ok: load - failed, failed, retries, outage });
  }
  const peak = Math.max(...rows.map((r) => r.load));
  const overloaded = rows.filter((r) => r.load > CAPACITY).length;
  return { rows, gaveUp, sent, peak, overloaded };
}

const W = 600;
const H = 200;
const PAD = { l: 36, r: 8, t: 10, b: 22 };

export default function RetryStormSim() {
  const [choice, setChoice] = useState("immediate");
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const results = useMemo(() => Object.fromEntries(STRATEGIES.map((s) => [s.value, simulate(s)])), []);
  const res = results[choice];
  const yMax = Math.max(...Object.values(results).map((r) => r.peak)) * 1.05;
  const bw = (W - PAD.l - PAD.r) / TICKS;
  const y = (v) => H - PAD.b - (v / yMax) * (H - PAD.t - PAD.b);

  const ref = useTicker(() => {
    if (t >= TICKS + 8) setT(0);
    else setT(t + 1);
  }, 140, playing);

  return (
    <WidgetFrame
      title="Retry storms and backoff"
      tag="Simulation"
      hint="A server handles 100 requests per tick against steady demand of 60, and does less useful work when overloaded. It fails completely for 6 ticks. Failed requests are retried (up to 6 attempts) with the chosen strategy. Grey bars are new requests, rose bars are retries."
      actions={
        <>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>{playing ? "Pause" : "Play"}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setT(0)}>Replay</button>
        </>
      }
    >
      <div className="net-toolbar">
        <Segmented label="Retry strategy" value={choice} onChange={(v) => { setChoice(v); setT(0); }} options={STRATEGIES.map(({ value, label }) => ({ value, label }))} />
      </div>
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="net-chart" role="img" aria-label={`Load per tick with ${choice} retries; peak ${res.peak}`}>
          <rect x={PAD.l + OUTAGE[0] * bw} y={PAD.t} width={(OUTAGE[1] - OUTAGE[0]) * bw} height={H - PAD.t - PAD.b} className="rs-outage" />
          <text x={PAD.l + OUTAGE[0] * bw + 4} y={PAD.t + 12} className="net-axis">outage</text>
          {[0, 0.5, 1].map((f) => (
            <text key={f} x={PAD.l - 6} y={y(yMax * f) + 4} textAnchor="end" className="net-axis">{Math.round(yMax * f)}</text>
          ))}
          {res.rows.filter((r) => r.t <= t).map((r) => {
            const fresh = Math.min(DEMAND, r.load);
            return (
              <g key={r.t}>
                <rect x={PAD.l + r.t * bw + 1} y={y(fresh)} width={bw - 2} height={H - PAD.b - y(fresh)} className="rs-new" />
                {r.retries > 0 && <rect x={PAD.l + r.t * bw + 1} y={y(r.load)} width={bw - 2} height={y(fresh) - y(r.load)} className="rs-retry" />}
              </g>
            );
          })}
          <line x1={PAD.l} x2={W - PAD.r} y1={y(CAPACITY)} y2={y(CAPACITY)} className="cw-cap" />
          <text x={W - PAD.r - 4} y={y(CAPACITY) - 5} textAnchor="end" className="cw-cap-label">capacity 100</text>
          {[0, 15, 30, 45, 60].map((v) => <text key={v} x={PAD.l + v * bw} y={H - 6} textAnchor="middle" className="net-axis">{v}</text>)}
        </svg>
      </div>
      <div className="table-wrap">
        <table className="rs-table">
          <thead>
            <tr><th scope="col">Strategy</th><th scope="col">Peak load</th><th scope="col">Total requests sent</th><th scope="col">Ticks over capacity</th><th scope="col">Requests that failed for good</th></tr>
          </thead>
          <tbody>
            {STRATEGIES.map((s) => {
              const r = results[s.value];
              return (
                <tr key={s.value} className={s.value === choice ? "is-current" : undefined}>
                  <th scope="row">{s.label}</th>
                  <td>{r.peak}</td>
                  <td>{r.sent.toLocaleString()}</td>
                  <td>{r.overloaded}</td>
                  <td>{r.gaveUp.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="net-note">
        {choice === "immediate" && "Immediate retries pile every failure onto the next tick. After the outage ends, load is still far above capacity, the overloaded server gets less done, and requests keep failing until they run out of attempts. The server stays overloaded long after the original problem is gone."}
        {choice === "fixed" && "A fixed delay just shifts the pile-up. Everyone who failed together retries together, in synchronised waves."}
        {choice === "exp" && "Exponential backoff thins out retries over time, but without randomness the clients that failed together still come back together, as spikes at 1, 2, 4 and 8 ticks."}
        {choice === "jitter" && "Backoff with jitter spreads retries across the window, so the recovering server sees a smooth, survivable load. This is the pattern to use."}
      </p>
    </WidgetFrame>
  );
}
