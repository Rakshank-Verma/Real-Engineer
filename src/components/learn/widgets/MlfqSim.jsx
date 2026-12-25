import { useMemo, useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

// A three-level multi-level feedback queue, simulated one millisecond at a time.
const LEVELS = 3;
const QUANTUM = 10;
const HORIZON = 300;

const SCENARIOS = {
  short: {
    label: "Long job + short job",
    note: "B arrives at 100 ms. It starts at the top, so it runs almost immediately, as if the scheduler had guessed it was short.",
    jobs: [
      { name: "A", arrival: 0, len: Infinity, burst: Infinity, io: 0 },
      { name: "B", arrival: 100, len: 20, burst: Infinity, io: 0 },
    ],
  },
  interactive: {
    label: "With an interactive job",
    note: "B runs 1 ms, then waits 4 ms for I/O. It never uses up its allotment, so it stays at the top and gets the CPU the moment it's ready.",
    jobs: [
      { name: "A", arrival: 0, len: Infinity, burst: Infinity, io: 0 },
      { name: "B", arrival: 50, len: Infinity, burst: 1, io: 4 },
    ],
  },
  gaming: {
    label: "Gaming the scheduler",
    note: "B runs 9 ms of a 10 ms slice, then does a 1 ms I/O. Under the old rules it keeps top priority forever and takes most of the CPU.",
    jobs: [
      { name: "A", arrival: 0, len: Infinity, burst: Infinity, io: 0 },
      { name: "B", arrival: 50, len: Infinity, burst: 9, io: 1 },
    ],
  },
  starve: {
    label: "Starvation",
    note: "B and C are interactive and keep the top queue busy. Under rules 4a/4b and without a priority boost, the long job A never runs again once they arrive. A boost (or the stricter rule 4) lets it back in.",
    jobs: [
      { name: "A", arrival: 0, len: Infinity, burst: Infinity, io: 0 },
      { name: "B", arrival: 40, len: Infinity, burst: 5, io: 5 },
      { name: "C", arrival: 40, len: Infinity, burst: 5, io: 5 },
    ],
  },
};

export function run(jobsSpec, accounting, boostEvery) {
  const jobs = jobsSpec.map((j) => ({ ...j, level: LEVELS - 1, used: 0, left: j.len, burstLeft: j.burst, ioLeft: 0, state: "new", seq: 0 }));
  let seq = 0;
  const timeline = [];
  const cpu = Object.fromEntries(jobs.map((j) => [j.name, 0]));
  for (let t = 0; t < HORIZON; t += 1) {
    if (boostEvery && t > 0 && t % boostEvery === 0) {
      for (const j of jobs) {
        j.level = LEVELS - 1;
        j.used = 0;
      }
    }
    for (const j of jobs) {
      if (j.state === "new" && j.arrival <= t) {
        j.state = "ready";
        j.seq = ++seq;
      } else if (j.state === "io") {
        j.ioLeft -= 1;
        if (j.ioLeft <= 0) {
          j.state = "ready";
          j.burstLeft = j.burst;
          j.seq = ++seq;
        }
      }
    }
    const ready = jobs.filter((j) => j.state === "ready");
    if (!ready.length) {
      timeline.push(null);
      continue;
    }
    const job = ready.reduce((a, b) => (b.level > a.level || (b.level === a.level && b.seq < a.seq) ? b : a));
    timeline.push({ name: job.name, level: job.level });
    cpu[job.name] += 1;
    job.used += 1;
    job.left -= 1;
    job.burstLeft -= 1;
    if (job.left <= 0) {
      job.state = "done";
      continue;
    }
    if (job.burstLeft <= 0) {
      job.state = "io";
      job.ioLeft = job.io;
      if (accounting === "old") job.used = 0; // giving up the CPU early resets the allotment
    }
    if (job.used >= QUANTUM) {
      job.level = Math.max(0, job.level - 1);
      job.used = 0;
      job.seq = ++seq; // to the back of its (new) queue
    }
  }
  return { timeline, cpu };
}

export default function MlfqSim() {
  const [scenario, setScenario] = useState("gaming");
  const [accounting, setAccounting] = useState("old");
  const [boost, setBoost] = useState(false);
  const [boostEvery, setBoostEvery] = useState(50);
  const spec = SCENARIOS[scenario];
  const { timeline, cpu } = useMemo(() => run(spec.jobs, accounting, boost ? boostEvery : 0), [spec, accounting, boost, boostEvery]);
  const busy = timeline.filter(Boolean).length || 1;

  return (
    <WidgetFrame
      title="Multi-level feedback queue"
      tag="Simulation"
      hint="Three priority levels, a 10 ms allotment per level. New jobs start at the top; using up the allotment moves a job down. Switch the rules and watch which job gets the CPU."
      actions={
        <label className="net-check">
          <input type="checkbox" checked={boost} onChange={(e) => setBoost(e.target.checked)} /> Priority boost (rule 5)
        </label>
      }
    >
      <div className="net-toolbar">
        <Segmented label="Scenario" options={Object.entries(SCENARIOS).map(([value, s]) => ({ value, label: s.label }))} value={scenario} onChange={setScenario} />
      </div>
      <div className="net-toolbar">
        <Segmented
          label="Accounting rule"
          options={[
            { value: "old", label: "Rules 4a/4b: I/O keeps priority" },
            { value: "new", label: "Rule 4: allotment counts across I/O" },
          ]}
          value={accounting}
          onChange={setAccounting}
        />
        {boost && (
          <div className="os-inline-slider">
            <Slider label="Boost every" min={20} max={150} step={10} value={boostEvery} onChange={setBoostEvery} format={(v) => `${v} ms`} />
          </div>
        )}
      </div>

      <div className="mlfq" role="img" aria-label="Timeline of which job ran at each priority level">
        {Array.from({ length: LEVELS }, (_, k) => LEVELS - 1 - k).map((level) => (
          <div className="mlfq-row" key={level}>
            <span className="mlfq-label">Q{level}{level === LEVELS - 1 ? " (high)" : level === 0 ? " (low)" : ""}</span>
            <div className="mlfq-track">
              {timeline.map((slot, t) =>
                slot && slot.level === level ? (
                  <span key={t} className={`mlfq-cell is-${slot.name.toLowerCase()}`} style={{ left: `${(t / HORIZON) * 100}%` }} />
                ) : null,
              )}
              {boost && Array.from({ length: Math.floor((HORIZON - 1) / boostEvery) }, (_, i) => (
                <i key={i} className="mlfq-boost" style={{ left: `${(((i + 1) * boostEvery) / HORIZON) * 100}%` }} />
              ))}
            </div>
          </div>
        ))}
        <div className="mlfq-axis">
          {[0, 75, 150, 225, 300].map((t) => (
            <span key={t} style={{ left: `${(t / HORIZON) * 100}%` }}>{t} ms</span>
          ))}
        </div>
      </div>

      <dl className="net-kv">
        {Object.entries(cpu).map(([name, ms]) => (
          <div key={name}>
            <dt><span className={`os-swatch is-${name.toLowerCase()}`} /> Job {name} CPU share</dt>
            <dd>{Math.round((ms / busy) * 100)}% ({ms} ms)</dd>
          </div>
        ))}
      </dl>
      <p className="net-note">{spec.note}</p>
    </WidgetFrame>
  );
}
