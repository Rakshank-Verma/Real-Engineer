import { useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

const D1 = 0b10110010;
const D2 = 0b01101100;
const bin = (n) => n.toString(2).padStart(8, "0");

const modes = {
  rep: { label: "3× replication", data: 0, parity: 0, copies: 3, tolerate: 2, overhead: 200, read: "1 node (any copy)" },
  xor: { label: "XOR parity 2+1", data: 2, parity: 1, tolerate: 1, overhead: 50, read: "2 nodes" },
  ec42: { label: "Erasure 4+2", data: 4, parity: 2, tolerate: 2, overhead: 50, read: "4 nodes" },
  ec84: { label: "Erasure 8+4", data: 8, parity: 4, tolerate: 4, overhead: 50, read: "8 nodes" },
};

function nodesFor(mode) {
  const m = modes[mode];
  if (mode === "rep") return Array.from({ length: 3 }, (_, i) => ({ id: i, label: `Copy ${i + 1}`, kind: "copy" }));
  return [
    ...Array.from({ length: m.data }, (_, i) => ({ id: i, label: `d${i + 1}`, kind: "data" })),
    ...Array.from({ length: m.parity }, (_, i) => ({ id: m.data + i, label: `p${i + 1}`, kind: "parity" })),
  ];
}

export default function ErasureCodingSim() {
  const [mode, setMode] = useState("ec42");
  const [failed, setFailed] = useState(new Set());
  const m = modes[mode];
  const nodes = nodesFor(mode);
  const lost = failed.size > m.tolerate;
  const degraded = failed.size > 0 && !lost;

  function pick(next) {
    setMode(next);
    setFailed(new Set());
  }

  function toggle(id) {
    setFailed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // The XOR toy shows the actual bits: any one missing chunk is the XOR of the other two.
  const xorValues = [D1, D2, D1 ^ D2];
  const xorMissing = mode === "xor" && failed.size === 1 ? [...failed][0] : null;
  const rebuilt = xorMissing !== null ? xorValues.filter((_, i) => i !== xorMissing).reduce((a, b) => a ^ b) : null;

  return (
    <WidgetFrame
      title="Replication vs erasure coding"
      tag="Simulation"
      hint="Click nodes to fail them. Compare how many failures each scheme survives and how much extra storage it pays for that durability."
      actions={
        <>
          <Segmented label="Durability scheme" value={mode} onChange={pick} options={Object.entries(modes).map(([value, x]) => ({ value, label: x.label }))} />
          <button type="button" className="btn btn-text" onClick={() => setFailed(new Set())} disabled={failed.size === 0}>Repair all</button>
        </>
      }
    >
      <div className="ec-nodes" style={{ "--cols": Math.min(nodes.length, 6) }}>
        {nodes.map((n) => {
          const down = failed.has(n.id);
          return (
            <motion.button
              type="button"
              key={`${mode}${n.id}`}
              className={`ec-node is-${n.kind}${down ? " is-down" : ""}`}
              onClick={() => toggle(n.id)}
              aria-pressed={down}
              aria-label={`${n.label} on node ${n.id + 1}${down ? ", failed" : ""}`}
              animate={{ scale: down ? 0.94 : 1 }}
            >
              <span className="ec-node-name">Node {n.id + 1}</span>
              <strong>{n.label}</strong>
              {mode === "xor" && <code>{down ? "????????" : bin(xorValues[n.id])}</code>}
              <small>{down ? "failed" : n.kind === "parity" ? "parity" : n.kind === "copy" ? "full object" : "data chunk"}</small>
            </motion.button>
          );
        })}
      </div>

      {mode === "xor" && (
        <p className="ec-xor">
          p1 = d1 XOR d2 = <code>{bin(D1)}</code> ⊕ <code>{bin(D2)}</code> = <code>{bin(D1 ^ D2)}</code>
          {rebuilt !== null && <> · rebuilt {nodes[xorMissing].label} = <code className="is-ok">{bin(rebuilt)}</code></>}
        </p>
      )}

      <div className="ec-summary">
        <div className={`ec-status${lost ? " is-lost" : degraded ? " is-degraded" : ""}`} role="status">
          <span>Object status</span>
          <strong>{lost ? "Data lost" : degraded ? "Readable, rebuilding" : "Healthy"}</strong>
          <small>
            {lost
              ? `${failed.size} failures, but this scheme survives only ${m.tolerate}.`
              : degraded
                ? mode === "rep"
                  ? "Read from a surviving copy and re-replicate."
                  : `Missing chunks are recomputed from any ${m.data} survivors.`
                : `Survives any ${m.tolerate} node failure${m.tolerate > 1 ? "s" : ""}.`}
          </small>
        </div>
        <dl className="ec-stats">
          <div><dt>Extra storage</dt><dd>+{m.overhead}%</dd></div>
          <div><dt>Bytes stored per 1 GB</dt><dd>{(1 + m.overhead / 100).toFixed(1)} GB</dd></div>
          <div><dt>Failures survived</dt><dd>{m.tolerate}</dd></div>
          <div><dt>A normal read touches</dt><dd>{m.read}</dd></div>
        </dl>
      </div>
    </WidgetFrame>
  );
}
