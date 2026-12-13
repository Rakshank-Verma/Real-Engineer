import { useEffect, useRef, useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

const POINTS = 72; // samples on screen, one every 10 seconds = 12 minutes
const W = 600;
const H = 200;
const PAD = 26;

function nextValue(prev, spike) {
  if (spike > 0) return Math.min(99, 88 + Math.random() * 10);
  const target = 42;
  return Math.max(5, Math.min(80, prev + (target - prev) * 0.15 + (Math.random() - 0.5) * 12));
}

function seed() {
  const out = [];
  let v = 40;
  for (let i = 0; i < POINTS; i += 1) {
    v = nextValue(v, 0);
    out.push(v);
  }
  return out;
}

// Average each group of 6 raw samples (10 s) into one 1-minute point, drawn across the same span.
function rollup(series) {
  return series.map((_, i) => {
    const start = i - (i % 6);
    const chunk = series.slice(start, start + 6);
    return chunk.reduce((a, b) => a + b, 0) / chunk.length;
  });
}

// Evaluate the rule on every sample: pending while over the threshold, firing once it has stayed over for `forN` samples.
function evaluate(series, threshold, forN) {
  let run = 0;
  return series.map((v) => {
    run = v > threshold ? run + 1 : 0;
    if (run === 0) return "ok";
    return run > forN ? "firing" : "pending";
  });
}

export default function MetricsAlertSim() {
  const [series, setSeries] = useState(seed);
  const [playing, setPlaying] = useState(true);
  const [threshold, setThreshold] = useState(80);
  const [forN, setForN] = useState(3);
  const [view, setView] = useState("raw");
  const [notified, setNotified] = useState(0);
  const spikeRef = useRef(0);
  const lastState = useRef("ok");

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      const spike = spikeRef.current;
      spikeRef.current = Math.max(0, spike - 1);
      setSeries((s) => [...s.slice(1), nextValue(s[s.length - 1], spike)]);
    }, 650);
    return () => clearInterval(id);
  }, [playing]);

  const shown = view === "raw" ? series : rollup(series);
  const states = evaluate(shown, threshold, forN);
  const state = states[states.length - 1];

  useEffect(() => {
    if (state === "firing" && lastState.current !== "firing") setNotified((n) => n + 1);
    lastState.current = state;
  }, [state]);

  const x = (i) => PAD + (i / (POINTS - 1)) * (W - PAD * 2);
  const y = (v) => H - PAD - (v / 100) * (H - PAD * 2);
  const line = shown.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const rawLine = series.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  // Contiguous runs of pending / firing for the background bands.
  const bands = [];
  states.forEach((s, i) => {
    if (s === "ok") return;
    const last = bands[bands.length - 1];
    if (last && last.state === s && last.end === i - 1) last.end = i;
    else bands.push({ state: s, start: i, end: i });
  });

  return (
    <WidgetFrame
      title="Alert rule evaluator"
      tag="Simulation"
      hint="CPU usage streams in every 10 seconds. The rule fires when usage stays above the threshold for longer than the 'for' duration. Inject a short spike and a sustained one, then switch to 1-minute rollups."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => { spikeRef.current = 2; }}>Short spike (20 s)</button>
          <button type="button" className="btn btn-ghost" onClick={() => { spikeRef.current = 9; }}>Sustained load (90 s)</button>
          <button type="button" className="btn btn-text" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Resume"}</button>
          <Segmented
            label="Resolution"
            value={view}
            onChange={setView}
            options={[
              { value: "raw", label: "Raw 10 s" },
              { value: "rollup", label: "1-min average" },
            ]}
          />
        </>
      }
    >
      <div className="alert-grid">
        <svg viewBox={`0 0 ${W} ${H}`} className="alert-chart" role="img" aria-label={`CPU usage chart. Alert is ${state}.`}>
          {bands.map((b) => (
            <rect key={`${b.state}${b.start}`} x={x(b.start) - 3} width={Math.max(6, x(b.end) - x(b.start) + 6)} y={PAD - 6} height={H - PAD * 2 + 6} className={`alert-band is-${b.state}`} />
          ))}
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={PAD} x2={W - PAD} y1={y(v)} y2={y(v)} className="alert-gridline" />
              <text x={PAD - 6} y={y(v) + 4} textAnchor="end" className="alert-axis">{v}</text>
            </g>
          ))}
          {view === "rollup" && <path d={rawLine} className="alert-line is-ghost" />}
          <path d={line} className="alert-line" />
          <line x1={PAD} x2={W - PAD} y1={y(threshold)} y2={y(threshold)} className="alert-threshold" />
          <text x={W - PAD} y={y(threshold) - 6} textAnchor="end" className="alert-threshold-label">threshold {threshold}%</text>
          <text x={W - PAD} y={H - 6} textAnchor="end" className="alert-axis">now</text>
          <text x={PAD} y={H - 6} className="alert-axis">−12 min</text>
        </svg>
        <div className="alert-side">
          <div className={`alert-state is-${state}`} role="status">
            <span>Alert state</span>
            <strong>{state === "ok" ? "OK" : state === "pending" ? "Pending" : "Firing"}</strong>
            <small>{state === "ok" ? "Below the threshold" : state === "pending" ? "Over the threshold, waiting out the 'for' window" : "Notification sent to on-call"}</small>
          </div>
          <Slider label="Threshold" min={50} max={95} value={threshold} onChange={setThreshold} format={(v) => `${v}%`} />
          <Slider label="For (consecutive samples)" min={0} max={8} value={forN} onChange={setForN} format={(v) => (v === 0 ? "fire at once" : `${v * 10} s`)} />
          <div className="alert-count"><span>Notifications sent</span><strong>{notified}</strong></div>
        </div>
      </div>
      <p className="alert-note">
        {view === "rollup"
          ? "Averaging into 1-minute points saves storage, but a 20-second spike nearly vanishes. Alert on recent raw data; keep rollups for long-range dashboards."
          : forN === 0
            ? "With no 'for' window, every brief spike pages someone. That's how alert fatigue starts."
            : "The 'for' window filters out brief spikes but still catches sustained problems."}
      </p>
    </WidgetFrame>
  );
}
