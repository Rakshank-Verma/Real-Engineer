import { useMemo, useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

// Part 1: where the time goes in one disk I/O (seek + rotation + transfer).
// Part 2: disk scheduling: the order in which queued requests are served.
const DRIVES = {
  cheetah: { label: "15,000 RPM server drive", rpm: 15000, seek: 4, mbps: 125 },
  barracuda: { label: "7,200 RPM desktop drive", rpm: 7200, seek: 9, mbps: 105 },
};
const QUEUE = [98, 183, 37, 122, 14, 124, 65, 67];
const START = 53;
const TRACKS = 200;
const POLICIES = [
  { value: "fcfs", label: "FCFS" },
  { value: "sstf", label: "SSTF" },
  { value: "scan", label: "SCAN (elevator)" },
  { value: "cscan", label: "C-SCAN" },
];

export function schedule(policy, queue = QUEUE, start = START) {
  let order;
  if (policy === "fcfs") order = [...queue];
  else if (policy === "sstf") {
    const left = [...queue];
    order = [];
    let head = start;
    while (left.length) {
      const k = left.reduce((best, r, i) => (Math.abs(r - head) < Math.abs(left[best] - head) ? i : best), 0);
      head = left[k];
      order.push(...left.splice(k, 1));
    }
  } else {
    const up = queue.filter((r) => r >= start).sort((a, b) => a - b);
    const down = queue.filter((r) => r < start).sort((a, b) => b - a);
    if (policy === "scan") order = [...up, TRACKS - 1, ...down];
    else order = [...up, TRACKS - 1, 0, ...[...down].reverse()];
  }
  const path = [start, ...order];
  let distance = 0;
  for (let i = 1; i < path.length; i += 1) {
    // C-SCAN's return sweep (end → 0) is a fast reposition and isn't counted as servicing.
    if (policy === "cscan" && path[i - 1] === TRACKS - 1 && path[i] === 0) continue;
    distance += Math.abs(path[i] - path[i - 1]);
  }
  return { path, distance, order: order.filter((r) => queue.includes(r)) };
}

const W = 600;
const H = 220;

export default function DiskSim() {
  const [tab, setTab] = useState("time");
  const [drive, setDrive] = useState("cheetah");
  const [rpm, setRpm] = useState(DRIVES.cheetah.rpm);
  const [seek, setSeek] = useState(DRIVES.cheetah.seek);
  const [mbps, setMbps] = useState(DRIVES.cheetah.mbps);
  const [kb, setKb] = useState(4);
  const [policy, setPolicy] = useState("sstf");

  const pick = (d) => {
    setDrive(d);
    setRpm(DRIVES[d].rpm);
    setSeek(DRIVES[d].seek);
    setMbps(DRIVES[d].mbps);
  };
  const rotate = 60000 / rpm / 2; // average: half a revolution, in ms
  const transfer = (kb / 1024 / mbps) * 1000;
  const total = seek + rotate + transfer;
  const randomRate = kb / 1024 / (total / 1000);
  const seqRate = 100 / ((seek + rotate + (100 / mbps) * 1000) / 1000); // one 100 MB sequential read
  const sched = useMemo(() => schedule(policy), [policy]);
  const all = useMemo(() => POLICIES.map((p) => ({ ...p, ...schedule(p.value) })), []);

  return (
    <WidgetFrame
      title="Hard disk drives"
      tag="Try it"
      hint="A disk I/O pays for moving the arm (seek), waiting for the sector to spin under the head (rotation), and then reading it (transfer). The scheduler can reorder queued requests to cut seeking."
    >
      <div className="net-toolbar">
        <Segmented label="View" options={[{ value: "time", label: "Where the time goes" }, { value: "sched", label: "Disk scheduling" }]} value={tab} onChange={setTab} />
      </div>
      {tab === "time" ? (
        <>
          <div className="net-toolbar">
            <Segmented label="Drive" options={Object.entries(DRIVES).map(([value, d]) => ({ value, label: d.label }))} value={drive} onChange={pick} />
          </div>
          <div className="net-controls">
            <Slider label="Spindle speed" min={5400} max={15000} step={600} value={rpm} onChange={setRpm} format={(v) => `${v.toLocaleString()} RPM`} />
            <Slider label="Average seek" min={1} max={15} step={0.5} value={seek} onChange={setSeek} format={(v) => `${v} ms`} />
            <Slider label="Transfer rate" min={50} max={250} step={5} value={mbps} onChange={setMbps} format={(v) => `${v} MB/s`} />
            <Slider label="Request size" min={4} max={1024} step={4} value={kb} onChange={setKb} format={(v) => `${v} KB`} />
          </div>
          <div className="disk-bar" role="img" aria-label={`Seek ${seek} ms, rotation ${rotate.toFixed(1)} ms, transfer ${transfer.toFixed(2)} ms`}>
            <span className="is-seek" style={{ flexGrow: seek }}>seek {seek} ms</span>
            <span className="is-rot" style={{ flexGrow: rotate }}>rotation {rotate.toFixed(1)} ms</span>
            <span className="is-xfer" style={{ flexGrow: Math.max(transfer, 0.0001) }}>{transfer >= 1 ? `transfer ${transfer.toFixed(1)} ms` : ""}</span>
          </div>
          <dl className="net-kv">
            <div><dt>One random {kb} KB read</dt><dd>{total.toFixed(2)} ms</dd></div>
            <div><dt>Random-read throughput</dt><dd>{randomRate.toFixed(2)} MB/s</dd></div>
            <div><dt>Sequential throughput</dt><dd>{seqRate.toFixed(0)} MB/s</dd></div>
            <div><dt>Sequential vs random</dt><dd>{Math.round(seqRate / randomRate)}×</dd></div>
          </dl>
          <p className="net-note">
            For small random requests, transfer is a rounding error: the disk spends almost all its time positioning. That's why file systems and databases go to great lengths to make I/O sequential, and why SSDs changed everything.
          </p>
        </>
      ) : (
        <>
          <div className="net-toolbar">
            <Segmented label="Scheduling policy" options={POLICIES} value={policy} onChange={setPolicy} />
          </div>
          <svg className="net-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Head path: ${sched.path.join(" → ")}`}>
            {[0, 50, 100, 150, 199].map((tr) => (
              <g key={tr}>
                <line className="net-grid" x1={(tr / TRACKS) * W} x2={(tr / TRACKS) * W} y1="0" y2={H} />
                <text className="net-axis" x={(tr / TRACKS) * W + 3} y={H - 4}>{tr}</text>
              </g>
            ))}
            <polyline
              className="disk-path"
              points={sched.path.map((tr, i) => `${(tr / TRACKS) * W},${14 + (i / (sched.path.length - 1)) * (H - 36)}`).join(" ")}
            />
            {sched.path.map((tr, i) => (
              <circle key={i} className={`disk-dot${QUEUE.includes(tr) ? "" : " is-edge"}${i === 0 ? " is-start" : ""}`} cx={(tr / TRACKS) * W} cy={14 + (i / (sched.path.length - 1)) * (H - 36)} r={i === 0 ? 5 : 4} />
            ))}
          </svg>
          <p className="net-sub">Head starts at track {START}; queue: {QUEUE.join(", ")}</p>
          <div className="table-wrap">
            <table className="data-table os-table">
              <thead><tr><th>Policy</th><th>Service order</th><th>Tracks moved</th></tr></thead>
              <tbody>
                {all.map((p) => (
                  <tr key={p.value} className={p.value === policy ? "is-current" : undefined}>
                    <th>{p.label}</th><td>{p.order.join(" → ")}</td><td>{p.distance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="net-note">
            {policy === "sstf"
              ? "Shortest seek first moves the head least here, but a steady stream of nearby requests can starve far-away ones."
              : policy === "fcfs"
                ? "First come, first served is fair but zig-zags across the platter."
                : policy === "scan"
                  ? "The elevator sweeps one way, then back. No starvation, but requests just behind the head wait a full sweep."
                  : "C-SCAN only services on the way up, then jumps back to 0 (that fast return isn't counted above), giving more uniform waiting times than SCAN."}{" "}
            Real drives also account for rotation (shortest positioning time first), and modern disks schedule internally.
          </p>
        </>
      )}
    </WidgetFrame>
  );
}
