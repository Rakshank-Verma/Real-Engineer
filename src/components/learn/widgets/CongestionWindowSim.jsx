import { useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

const ROUNDS = 60;
const W = 600;
const H = 220;
const PAD = { l: 38, r: 12, t: 12, b: 26 };
const MSS_KB = 1.46;
const RTT_MS = 100;
const BETA_CUBIC = 0.7;
const C_CUBIC = 0.4;

const initial = () => ({ round: 0, cwnd: 1, ssthresh: Infinity, phase: "Slow start", wmax: 0, since: 0, history: [{ r: 0, cwnd: 1, ssthresh: null }], events: [], pending: null });

// Advance one round trip. `cap` is the bottleneck: going above it causes a loss.
function step(s, algo, cap, autoLoss) {
  let { cwnd, ssthresh, phase, wmax, since } = s;
  let event = s.pending;
  if (!event && autoLoss && cwnd > cap) event = "dupack";
  const round = s.round + 1;

  if (event === "timeout") {
    ssthresh = Math.max(2, Math.floor(cwnd / 2));
    wmax = cwnd;
    cwnd = 1;
    since = 0;
    phase = "Slow start (after timeout)";
  } else if (event === "dupack") {
    wmax = cwnd;
    since = 0;
    if (algo === "cubic") {
      cwnd = Math.max(2, Math.round(cwnd * BETA_CUBIC));
      ssthresh = cwnd;
    } else {
      ssthresh = Math.max(2, Math.floor(cwnd / 2));
      cwnd = ssthresh;
    }
    phase = "Fast recovery → congestion avoidance";
  } else if (cwnd < ssthresh) {
    cwnd = Math.min(cwnd * 2, ssthresh === Infinity ? cwnd * 2 : Math.max(ssthresh, cwnd + 1));
    phase = "Slow start";
  } else if (algo === "cubic" && wmax > 0) {
    since += 1;
    const k = Math.cbrt((wmax * (1 - BETA_CUBIC)) / C_CUBIC);
    const target = C_CUBIC * (since - k) ** 3 + wmax;
    cwnd = Math.max(cwnd + 0.5, Math.round(target * 10) / 10);
    phase = since < k ? "CUBIC: concave climb back to the old maximum" : "CUBIC: convex probing beyond it";
  } else {
    cwnd += 1;
    phase = "Congestion avoidance (+1 per RTT)";
  }

  return {
    round,
    cwnd,
    ssthresh,
    phase,
    wmax,
    since,
    pending: null,
    history: [...s.history, { r: round, cwnd, ssthresh: ssthresh === Infinity ? null : ssthresh }],
    events: event ? [...s.events, { r: round, type: event }] : s.events,
  };
}

export default function CongestionWindowSim() {
  const [algo, setAlgo] = useState("reno");
  const [cap, setCap] = useState(40);
  const [rwnd, setRwnd] = useState(64);
  const [autoLoss, setAutoLoss] = useState(true);
  const [s, setS] = useState(initial);
  const [playing, setPlaying] = useState(true);

  const ref = useTicker(() => {
    setS((cur) => {
      if (cur.round >= ROUNDS) return cur;
      return step(cur, algo, cap, autoLoss);
    });
  }, 450, playing);

  const done = s.round >= ROUNDS;
  const yMax = Math.max(64, ...s.history.map((h) => h.cwnd)) * 1.1;
  const x = (r) => PAD.l + (r / ROUNDS) * (W - PAD.l - PAD.r);
  const y = (v) => H - PAD.b - (v / yMax) * (H - PAD.t - PAD.b);
  const line = s.history.map((h) => `${x(h.r)},${y(h.cwnd)}`).join(" ");
  const effective = Math.min(s.cwnd, rwnd);
  const throughput = (effective * MSS_KB) / (RTT_MS / 1000);

  function reset(nextAlgo = algo) {
    setAlgo(nextAlgo);
    setS(initial());
    setPlaying(true);
  }

  return (
    <WidgetFrame
      title="TCP congestion window"
      tag="Simulation"
      hint="Each tick is one round trip. Watch slow start double the window, then the sawtooth of additive increase and multiplicative decrease. Inject losses yourself, or let the bottleneck cause them."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setS((c) => ({ ...c, pending: "dupack" }))} disabled={done}>Lose a packet (3 dup ACKs)</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setS((c) => ({ ...c, pending: "timeout" }))} disabled={done}>Retransmission timeout</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => (done ? reset() : setPlaying((p) => !p))}>{done ? "Run again" : playing ? "Pause" : "Play"}</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => reset()}>Reset</button>
        </>
      }
    >
      <div className="net-toolbar">
        <Segmented label="Algorithm" value={algo} onChange={reset} options={[{ value: "reno", label: "Reno (AIMD)" }, { value: "cubic", label: "CUBIC" }]} />
        <label className="net-check">
          <input type="checkbox" checked={autoLoss} onChange={(e) => setAutoLoss(e.target.checked)} /> Loss when the window exceeds the bottleneck
        </label>
      </div>
      <div className="net-controls">
        <Slider label="Bottleneck capacity" min={12} max={80} value={cap} onChange={setCap} format={(v) => `${v} segments`} />
        <Slider label="Receiver window (rwnd)" min={8} max={96} value={rwnd} onChange={setRwnd} format={(v) => `${v} segments`} />
      </div>
      <div ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} className="net-chart" role="img" aria-label={`Congestion window over ${s.round} round trips, currently ${s.cwnd} segments`}>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(yMax * f)} y2={y(yMax * f)} className="net-grid" />
              <text x={PAD.l - 6} y={y(yMax * f) + 4} textAnchor="end" className="net-axis">{Math.round(yMax * f)}</text>
            </g>
          ))}
          {[0, 15, 30, 45, 60].map((r) => (
            <text key={r} x={x(r)} y={H - 8} textAnchor="middle" className="net-axis">{r}</text>
          ))}
          {autoLoss && <line x1={PAD.l} x2={W - PAD.r} y1={y(cap)} y2={y(cap)} className="cw-cap" />}
          {autoLoss && <text x={W - PAD.r - 4} y={y(cap) - 5} textAnchor="end" className="cw-cap-label">bottleneck</text>}
          <line x1={PAD.l} x2={W - PAD.r} y1={y(rwnd)} y2={y(rwnd)} className="cw-rwnd" />
          <text x={PAD.l + 6} y={y(rwnd) - 5} className="cw-rwnd-label">rwnd</text>
          {s.history.some((h) => h.ssthresh) && (
            <polyline points={s.history.filter((h) => h.ssthresh).map((h) => `${x(h.r)},${y(h.ssthresh)}`).join(" ")} className="cw-ssthresh" />
          )}
          <polyline points={line} className="cw-line" />
          {s.events.map((e) => (
            <g key={`${e.r}${e.type}`} className={`cw-event is-${e.type}`}>
              <line x1={x(e.r)} x2={x(e.r)} y1={PAD.t} y2={H - PAD.b} />
            </g>
          ))}
          <circle cx={x(s.round)} cy={y(s.cwnd)} r="4.5" className="cw-dot" />
        </svg>
        <div className="cw-legend">
          <span><i className="cw-k-line" /> cwnd</span>
          <span><i className="cw-k-ss" /> ssthresh</span>
          <span><i className="cw-k-dup" /> 3 dup ACKs</span>
          <span><i className="cw-k-to" /> timeout</span>
        </div>
      </div>
      <dl className="net-kv">
        <div><dt>Round trip</dt><dd>{s.round} / {ROUNDS}</dd></div>
        <div><dt>cwnd</dt><dd>{Math.round(s.cwnd * 10) / 10} segments</dd></div>
        <div><dt>ssthresh</dt><dd>{s.ssthresh === Infinity ? "∞ (not set yet)" : s.ssthresh}</dd></div>
        <div><dt>Sending window</dt><dd>min(cwnd, rwnd) = {Math.round(effective * 10) / 10}</dd></div>
        <div><dt>Throughput at 100 ms RTT</dt><dd>≈ {throughput >= 1000 ? `${(throughput / 1000).toFixed(1)} MB/s` : `${Math.round(throughput)} KB/s`}</dd></div>
      </dl>
      <p className="net-note" aria-live="polite">{s.phase}. {s.cwnd > rwnd ? "The receiver window is now the limit, not congestion control." : ""} This uses the classic 1-segment start so the doubling is easy to see; modern Linux starts at 10 segments.</p>
    </WidgetFrame>
  );
}
