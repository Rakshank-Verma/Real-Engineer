import { useRef, useState } from "react";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

// Lottery scheduling: each time slice, draw a random ticket. Over many draws the
// share converges on the ticket ratio; over a few it can be far off.
const W = 600;
const H = 180;

export default function LotterySim() {
  const [tickets, setTickets] = useState(75);
  const [history, setHistory] = useState([]); // cumulative share of A after each draw
  const winsA = useRef(0);

  // Computed outside a state updater so React's double-invoked updaters (StrictMode) can't double count.
  const draw = (count) => {
    const next = [...history];
    let wins = winsA.current;
    for (let i = 0; i < count; i += 1) {
      if (Math.floor(Math.random() * 100) < tickets) wins += 1; // tickets 0..A-1 belong to job A
      next.push(wins / (next.length + 1));
    }
    winsA.current = wins;
    setHistory(next);
  };
  const reset = (value = tickets) => {
    winsA.current = 0;
    setHistory([]);
    setTickets(value);
  };

  const n = history.length;
  const share = n ? history[n - 1] : 0;
  const maxX = Math.max(n, 100);
  // At most ~600 points: sample evenly, always keeping the last draw.
  const stride = Math.max(1, Math.ceil(n / 600));
  const points = history
    .map((v, i) => [i, v])
    .filter(([i]) => i % stride === 0 || i === n - 1)
    .map(([i, v]) => `${((i + 1) / maxX) * W},${H - v * H}`)
    .join(" ");

  return (
    <WidgetFrame
      title="Lottery scheduling"
      tag="Simulation"
      hint="Job A holds some of the 100 tickets and job B the rest. Every time slice the scheduler draws one ticket at random; the holder runs. Draw a few slices, then many."
      actions={
        <>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => draw(10)}>Run 10 slices</button>
          <button type="button" className="btn btn-sm" onClick={() => draw(100)}>Run 100</button>
          <button type="button" className="btn btn-sm" onClick={() => draw(1000)}>Run 1,000</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => reset()}>Reset</button>
        </>
      }
    >
      <div className="net-controls">
        <Slider label="Job A's tickets (of 100)" min={1} max={99} value={tickets} onChange={(v) => reset(v)} format={(v) => `${v} : ${100 - v}`} />
      </div>
      <svg className="net-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Job A's share of the CPU after ${n} slices: ${Math.round(share * 100)} percent`}>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} className="net-grid" x1="0" x2={W} y1={H - f * H} y2={H - f * H} />)}
        <line className="lot-target" x1="0" x2={W} y1={H - (tickets / 100) * H} y2={H - (tickets / 100) * H} />
        <text className="lot-target-label" x={W - 6} y={H - (tickets / 100) * H - 6} textAnchor="end">expected {tickets}%</text>
        {n > 0 && <polyline className="lot-line" points={points} />}
      </svg>
      <dl className="net-kv">
        <div><dt>Slices run</dt><dd>{n.toLocaleString()}</dd></div>
        <div><dt>Job A's actual share</dt><dd>{n ? `${(share * 100).toFixed(1)}%` : "—"}</dd></div>
        <div><dt>Off from the target by</dt><dd>{n ? `${Math.abs(share * 100 - tickets).toFixed(1)} points` : "—"}</dd></div>
      </dl>
      <p className="net-note">
        Randomness makes lottery scheduling tiny and stateless, but it's only fair on average. Over short runs one job can fall well behind. Stride scheduling gets the exact ratio deterministically, at the cost of global state per job.
      </p>
    </WidgetFrame>
  );
}
