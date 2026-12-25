import { useState } from "react";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

// RAID 0, 1, 4 and 5 across four disks: layout, capacity, performance, and what a failure costs.
const DISKS = 4;
const STRIPES = 4;
const LEVELS = [
  { value: "0", label: "RAID 0 (striping)" },
  { value: "1", label: "RAID 1 (mirroring)" },
  { value: "4", label: "RAID 4 (parity disk)" },
  { value: "5", label: "RAID 5 (rotating parity)" },
];

// Each cell: { kind: "data" | "mirror" | "parity", block?, stripe }
function layout(level) {
  const grid = Array.from({ length: STRIPES }, () => Array(DISKS).fill(null));
  let block = 0;
  for (let s = 0; s < STRIPES; s += 1) {
    if (level === "0") {
      for (let d = 0; d < DISKS; d += 1) grid[s][d] = { kind: "data", block: block++ };
    } else if (level === "1") {
      for (let d = 0; d < DISKS; d += 2) {
        grid[s][d] = { kind: "data", block };
        grid[s][d + 1] = { kind: "mirror", block: block++ };
      }
    } else {
      const parityDisk = level === "4" ? DISKS - 1 : DISKS - 1 - (s % DISKS);
      for (let d = 0; d < DISKS; d += 1) grid[s][d] = d === parityDisk ? { kind: "parity", stripe: s } : { kind: "data", block: block++ };
    }
  }
  return grid;
}

// Performance in units of one disk: S = sequential bandwidth, R = random I/Os.
const STATS = {
  0: { capacity: "N", usable: 1, tolerate: "0 disks", seqRead: "N·S", seqWrite: "N·S", randRead: "N·R", randWrite: "N·R", writeLatency: "T", note: "Fastest and all space usable, but any single failure loses data." },
  1: { capacity: "N/2", usable: 0.5, tolerate: "1 disk (up to N/2 if lucky)", seqRead: "(N/2)·S", seqWrite: "(N/2)·S", randRead: "N·R", randWrite: "(N/2)·R", writeLatency: "T", note: "Simple and fast for random reads; every write goes to two disks, and half the space is copies." },
  4: { capacity: "N − 1", usable: (DISKS - 1) / DISKS, tolerate: "1 disk", seqRead: "(N−1)·S", seqWrite: "(N−1)·S", randRead: "(N−1)·R", randWrite: "R/2", writeLatency: "2T", note: "Small writes must update the single parity disk, so random writes serialise on it: the small-write problem." },
  5: { capacity: "N − 1", usable: (DISKS - 1) / DISKS, tolerate: "1 disk", seqRead: "(N−1)·S", seqWrite: "(N−1)·S", randRead: "N·R", randWrite: "(N/4)·R", writeLatency: "2T", note: "Parity rotates across disks, so small writes spread out. Each still costs four I/Os (read old data and parity, write both)." },
};

export default function RaidSim() {
  const [level, setLevel] = useState("5");
  const [failed, setFailed] = useState(null);
  const grid = layout(level);
  const st = STATS[level];

  const lostBlocks = [];
  if (failed !== null) {
    grid.forEach((row) => {
      const cell = row[failed];
      if (cell?.kind !== "data") return;
      const recoverable = level === "1" ? row.some((c, d) => d !== failed && c?.block === cell.block) : level === "4" || level === "5";
      if (!recoverable) lostBlocks.push(cell.block);
    });
  }

  return (
    <WidgetFrame
      title="RAID levels"
      tag="Try it"
      hint="Four disks, four stripes. Pick a RAID level to see where each logical block lives, then fail a disk to see what survives."
      actions={
        <>
          {Array.from({ length: DISKS }, (_, d) => (
            <button key={d} type="button" className={`btn btn-sm${failed === d ? " is-on" : ""}`} onClick={() => setFailed(failed === d ? null : d)}>
              {failed === d ? `Replace disk ${d}` : `Fail disk ${d}`}
            </button>
          ))}
        </>
      }
    >
      <div className="net-toolbar">
        <Segmented label="RAID level" options={LEVELS} value={level} onChange={(v) => { setLevel(v); setFailed(null); }} />
      </div>
      <div className="raid" role="img" aria-label={`RAID ${level} layout across ${DISKS} disks`}>
        {Array.from({ length: DISKS }, (_, d) => (
          <div key={d} className={`raid-disk${failed === d ? " is-failed" : ""}`}>
            <span className="raid-disk-label">Disk {d}</span>
            {grid.map((row, s) => {
              const c = row[d];
              return (
                <span key={s} className={`raid-cell is-${c.kind}${failed === d ? " is-gone" : ""}${failed !== null && c.kind === "data" && lostBlocks.includes(c.block) ? " is-lost" : ""}`}>
                  {c.kind === "parity" ? `P${c.stripe}` : c.kind === "mirror" ? `${c.block}′` : c.block}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <dl className="net-kv">
        <div><dt>Usable capacity</dt><dd>{st.capacity} ({Math.round(st.usable * 100)}%)</dd></div>
        <div><dt>Survives</dt><dd>{st.tolerate}</dd></div>
        <div><dt>Random reads</dt><dd>{st.randRead}</dd></div>
        <div><dt>Random writes</dt><dd>{st.randWrite}</dd></div>
        <div><dt>Sequential read / write</dt><dd>{st.seqRead} / {st.seqWrite}</dd></div>
        <div><dt>Write latency</dt><dd>{st.writeLatency}</dd></div>
      </dl>
      <p className={`net-verdict${failed === null ? "" : lostBlocks.length ? " is-no" : " is-yes"}`} role="status">
        {failed === null
          ? st.note
          : lostBlocks.length
            ? `Disk ${failed} failed and blocks ${lostBlocks.join(", ")} are gone for good: RAID 0 has no redundancy.`
            : level === "1"
              ? `Disk ${failed} failed, but every block on it has a mirror copy. Reads continue from the mirror.`
              : `Disk ${failed} failed. Each missing block is rebuilt by XOR-ing the other blocks in its stripe with the parity, so reads get slower but nothing is lost. A second failure before the rebuild finishes would lose data.`}
      </p>
    </WidgetFrame>
  );
}
