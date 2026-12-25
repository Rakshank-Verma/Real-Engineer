import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

// FIFO, SJF, STCF and round robin on a small workload, as a Gantt chart with
// turnaround and response time per job.
const WORKLOADS = {
  equal: { label: "Three equal jobs", jobs: [["A", 0, 10], ["B", 0, 10], ["C", 0, 10]] },
  convoy: { label: "Long job first", jobs: [["A", 0, 100], ["B", 0, 10], ["C", 0, 10]] },
  late: { label: "Short jobs arrive late", jobs: [["A", 0, 100], ["B", 10, 10], ["C", 10, 10]] },
};
const POLICIES = [
  { value: "fifo", label: "FIFO" },
  { value: "sjf", label: "SJF" },
  { value: "stcf", label: "STCF" },
  { value: "rr", label: "Round robin" },
];
const JOB_CLASS = { A: "is-a", B: "is-b", C: "is-c" };

export function simulate(jobs, policy, quantum) {
  const rem = Object.fromEntries(jobs.map((j) => [j.name, j.len]));
  const first = {};
  const done = {};
  const segs = [];
  let t = 0;
  let switches = 0;
  let last = null;
  const push = (name, start, end) => {
    if (end <= start) return;
    const prev = segs[segs.length - 1];
    if (prev && prev.name === name && prev.end === start) prev.end = end;
    else segs.push({ name, start, end });
    if (name !== "idle") {
      if (first[name] === undefined) first[name] = start;
      if (last && last !== name) switches += 1;
      last = name;
    }
  };
  const pending = () => jobs.filter((j) => done[j.name] === undefined);
  const arrived = () => pending().filter((j) => j.arrival <= t);
  const queue = [];
  const queued = new Set();
  const enqueueArrivals = () => {
    for (const j of jobs) {
      if (j.arrival <= t && !queued.has(j.name) && done[j.name] === undefined) {
        queue.push(j);
        queued.add(j.name);
      }
    }
  };

  let guard = 0;
  while (pending().length && guard++ < 10000) {
    if (policy === "rr") {
      enqueueArrivals();
      if (!queue.length) {
        const next = Math.min(...pending().map((j) => j.arrival));
        push("idle", t, next);
        t = next;
        continue;
      }
      const job = queue.shift();
      const run = Math.min(quantum, rem[job.name]);
      push(job.name, t, t + run);
      t += run;
      rem[job.name] -= run;
      enqueueArrivals();
      if (rem[job.name] > 0) queue.push(job);
      else done[job.name] = t;
      continue;
    }
    const ready = arrived();
    if (!ready.length) {
      const next = Math.min(...pending().map((j) => j.arrival));
      push("idle", t, next);
      t = next;
      continue;
    }
    let job;
    if (policy === "fifo") job = ready.reduce((a, b) => (b.arrival < a.arrival ? b : a));
    else if (policy === "sjf") job = ready.reduce((a, b) => (b.len < a.len ? b : a));
    else job = ready.reduce((a, b) => (rem[b.name] < rem[a.name] ? b : a));
    let run = rem[job.name];
    if (policy === "stcf") {
      const later = pending().filter((j) => j.arrival > t).map((j) => j.arrival);
      if (later.length) run = Math.min(run, Math.min(...later) - t);
    }
    push(job.name, t, t + run);
    t += run;
    rem[job.name] -= run;
    if (rem[job.name] === 0) done[job.name] = t;
  }

  const rows = jobs.map((j) => ({
    name: j.name,
    arrival: j.arrival,
    len: j.len,
    turnaround: done[j.name] - j.arrival,
    response: first[j.name] - j.arrival,
  }));
  const avg = (k) => rows.reduce((n, r) => n + r[k], 0) / rows.length;
  return { segs, rows, end: t, switches, avgTurnaround: avg("turnaround"), avgResponse: avg("response") };
}

const fmt = (n) => (Number.isInteger(n) ? n : n.toFixed(1));

export default function SchedulerSim() {
  const [workload, setWorkload] = useState("convoy");
  const [policy, setPolicy] = useState("fifo");
  const [quantum, setQuantum] = useState(5);
  const jobs = WORKLOADS[workload].jobs.map(([name, arrival, len]) => ({ name, arrival, len }));
  const result = useMemo(() => simulate(jobs, policy, quantum), [workload, policy, quantum]); // eslint-disable-line react-hooks/exhaustive-deps
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * result.end));

  return (
    <WidgetFrame
      title="CPU scheduling policies"
      tag="Try it"
      hint="Pick a workload and a policy. Each bar is a stretch of time the CPU spends on one job. Compare average turnaround time (good for batch work) with average response time (good for interactive work)."
    >
      <div className="net-toolbar">
        <Segmented label="Workload" options={Object.entries(WORKLOADS).map(([value, w]) => ({ value, label: w.label }))} value={workload} onChange={setWorkload} />
      </div>
      <div className="net-toolbar">
        <Segmented label="Policy" options={POLICIES} value={policy} onChange={setPolicy} />
        {policy === "rr" && (
          <div className="os-inline-slider">
            <Slider label="Time slice" min={1} max={20} value={quantum} onChange={setQuantum} format={(v) => `${v} ms`} />
          </div>
        )}
      </div>

      <div className="gantt" role="img" aria-label={`Schedule: ${result.segs.map((s) => `${s.name} from ${s.start} to ${s.end}`).join(", ")}`}>
        <div className="gantt-bar">
          {result.segs.map((s, i) => (
            <motion.span
              key={`${policy}-${workload}-${quantum}-${i}`}
              className={`gantt-seg ${JOB_CLASS[s.name] ?? "is-idle"}`}
              style={{ width: `${((s.end - s.start) / result.end) * 100}%` }}
              initial={{ opacity: 0, scaleY: 0.4 }}
              animate={{ opacity: 1, scaleY: 1 }}
              transition={{ delay: Math.min(i, 30) * 0.02 }}
              title={`${s.name}: ${s.start}–${s.end} ms`}
            >
              {(s.end - s.start) / result.end > 0.04 ? s.name : ""}
            </motion.span>
          ))}
        </div>
        <div className="gantt-axis">
          {ticks.map((t, i) => (
            <span key={i} style={{ left: `${(t / result.end) * 100}%` }}>{t}</span>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table os-table">
          <thead>
            <tr><th>Job</th><th>Arrives</th><th>Length</th><th>Turnaround</th><th>Response</th></tr>
          </thead>
          <tbody>
            {result.rows.map((r) => (
              <tr key={r.name}>
                <th><span className={`os-swatch ${JOB_CLASS[r.name]}`} /> {r.name}</th>
                <td>{r.arrival} ms</td>
                <td>{r.len} ms</td>
                <td>{r.turnaround} ms</td>
                <td>{r.response} ms</td>
              </tr>
            ))}
            <tr className="is-total">
              <th>Average</th><td /><td />
              <td>{fmt(result.avgTurnaround)} ms</td>
              <td>{fmt(result.avgResponse)} ms</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="net-note">
        {policy === "rr"
          ? `Round robin gives every job the CPU quickly (low response time) but finishes them all late, and makes ${result.switches} context switches. A shorter slice improves response time but costs more switching overhead.`
          : policy === "fifo" && workload === "convoy"
            ? "The convoy effect: two short jobs wait behind one long one, so average turnaround balloons."
            : policy === "sjf" && workload === "late"
              ? "SJF can't help jobs that arrive after a long job has started: it never preempts."
              : `${result.switches} context switches. Preemptive policies (STCF, round robin) can react when new jobs arrive.`}
      </p>
    </WidgetFrame>
  );
}
