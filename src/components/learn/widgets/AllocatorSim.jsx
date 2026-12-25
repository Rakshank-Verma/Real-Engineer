import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

// A 64-unit heap managed with a free list. Step through malloc/free calls under
// different placement policies and watch external fragmentation build up.
const HEAP = 64;
const OPS = [
  ["malloc", "a", 10], ["malloc", "b", 6], ["malloc", "c", 12], ["malloc", "d", 4],
  ["malloc", "e", 14], ["free", "b"], ["free", "d"], ["malloc", "f", 3],
  ["free", "a"], ["malloc", "g", 5], ["malloc", "h", 9], ["free", "f"],
  ["malloc", "i", 7], ["free", "c"], ["malloc", "j", 15], ["malloc", "k", 8],
];
const POLICIES = [
  { value: "first", label: "First fit" },
  { value: "next", label: "Next fit" },
  { value: "best", label: "Best fit" },
  { value: "worst", label: "Worst fit" },
];

export function replay(policy, coalesce, steps) {
  // Blocks cover the heap in address order: { start, size, owner|null }.
  let blocks = [{ start: 0, size: HEAP, owner: null }];
  let cursor = 0; // next fit remembers where the last search ended
  const failed = [];
  for (const [op, name, size] of OPS.slice(0, steps)) {
    if (op === "free") {
      blocks = blocks.map((b) => (b.owner === name ? { ...b, owner: null } : b));
      if (coalesce) {
        const merged = [];
        for (const b of blocks) {
          const prev = merged[merged.length - 1];
          if (prev && !prev.owner && !b.owner) prev.size += b.size;
          else merged.push({ ...b });
        }
        blocks = merged;
      }
      continue;
    }
    const free = blocks.map((b, i) => [b, i]).filter(([b]) => !b.owner && b.size >= size);
    let pick = null;
    if (free.length) {
      if (policy === "first") pick = free[0];
      else if (policy === "best") pick = free.reduce((a, b) => (b[0].size < a[0].size ? b : a));
      else if (policy === "worst") pick = free.reduce((a, b) => (b[0].size > a[0].size ? b : a));
      else pick = free.find(([b]) => b.start >= cursor) ?? free[0];
    }
    if (!pick) {
      failed.push(name);
      continue;
    }
    const [blk, i] = pick;
    const used = { start: blk.start, size, owner: name };
    const rest = blk.size - size ? [{ start: blk.start + size, size: blk.size - size, owner: null }] : [];
    blocks = [...blocks.slice(0, i), used, ...rest, ...blocks.slice(i + 1)];
    cursor = blk.start + size;
  }
  const freeBlocks = blocks.filter((b) => !b.owner);
  const totalFree = freeBlocks.reduce((n, b) => n + b.size, 0);
  const largest = Math.max(0, ...freeBlocks.map((b) => b.size));
  return { blocks, failed, totalFree, largest, freeCount: freeBlocks.length };
}

const opText = ([op, name, size]) => (op === "malloc" ? `${name} = malloc(${size})` : `free(${name})`);

export default function AllocatorSim() {
  const [policy, setPolicy] = useState("first");
  const [coalesce, setCoalesce] = useState(true);
  const [steps, setSteps] = useState(OPS.length);
  const r = useMemo(() => replay(policy, coalesce, steps), [policy, coalesce, steps]);
  const frag = r.totalFree ? 1 - r.largest / r.totalFree : 0;
  const summary = useMemo(() => POLICIES.map((p) => ({ ...p, ...replay(p.value, coalesce, OPS.length) })), [coalesce]);

  return (
    <WidgetFrame
      title="Free-space management"
      tag="Simulation"
      hint="The same 16 malloc and free calls, replayed on a 64-unit heap. Placement policy decides which free chunk satisfies each request. Step through, then compare the policies at the end."
      actions={
        <>
          <button type="button" className="btn btn-sm" onClick={() => setSteps((s) => Math.max(0, s - 1))} disabled={steps === 0}>Back</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setSteps((s) => Math.min(OPS.length, s + 1))} disabled={steps === OPS.length}>Next call</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => setSteps(0)}>Restart</button>
          <label className="net-check">
            <input type="checkbox" checked={coalesce} onChange={(e) => setCoalesce(e.target.checked)} /> Coalesce neighbours on free
          </label>
        </>
      }
    >
      <div className="net-toolbar">
        <Segmented label="Placement policy" options={POLICIES} value={policy} onChange={setPolicy} />
        <span className="net-step-count">Call {steps} / {OPS.length}{steps ? `: ${opText(OPS[steps - 1])}` : ""}</span>
      </div>
      <div className="heap" role="img" aria-label={`Heap: ${r.blocks.map((b) => `${b.owner ?? "free"} ${b.size}`).join(", ")}`}>
        {r.blocks.map((b) => (
          <motion.span
            layout
            key={`${b.start}-${b.owner ?? "free"}`}
            className={`heap-block${b.owner ? " is-used" : " is-free"}`}
            style={{ flexGrow: b.size }}
            title={`${b.owner ? `${b.owner}: ` : "free: "}${b.size} units at ${b.start}`}
          >
            {b.size >= 3 ? (b.owner ?? b.size) : ""}
          </motion.span>
        ))}
      </div>
      <div className="heap-ops">
        {OPS.map((o, i) => (
          <button key={i} type="button" className={`heap-op${i < steps ? " is-done" : ""}${i === steps - 1 ? " is-current" : ""}${r.failed.includes(o[1]) && o[0] === "malloc" && i < steps ? " is-failed" : ""}`} onClick={() => setSteps(i + 1)}>
            {opText(o)}
          </button>
        ))}
      </div>
      <dl className="net-kv">
        <div><dt>Free space</dt><dd>{r.totalFree} units in {r.freeCount} chunks</dd></div>
        <div><dt>Largest free chunk</dt><dd>{r.largest}</dd></div>
        <div><dt>External fragmentation</dt><dd>{Math.round(frag * 100)}%</dd></div>
        <div><dt>Failed mallocs</dt><dd>{r.failed.length ? r.failed.join(", ") : "none"}</dd></div>
      </dl>
      {steps === OPS.length && (
        <div className="table-wrap">
          <table className="data-table os-table">
            <thead><tr><th>Policy</th><th>Failed requests</th><th>Free chunks</th><th>Largest chunk</th></tr></thead>
            <tbody>
              {summary.map((p) => (
                <tr key={p.value} className={p.value === policy ? "is-current" : undefined}>
                  <th>{p.label}</th><td>{p.failed.length ? p.failed.join(", ") : "none"}</td><td>{p.freeCount}</td><td>{p.largest}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="net-note">
        {coalesce
          ? "Fragmentation means there's enough free space in total but no single chunk big enough. No policy wins on every workload; best fit leaves tiny slivers, worst fit breaks up big chunks."
          : "Without coalescing, freed neighbours stay separate chunks, so even a mostly empty heap can fail large requests."}
      </p>
    </WidgetFrame>
  );
}
