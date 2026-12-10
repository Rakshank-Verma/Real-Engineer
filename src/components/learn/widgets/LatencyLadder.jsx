import { useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

// Widely cited latency figures (Jeff Dean / Peter Norvig, ~2010). Exact values drift with
// hardware; the orders of magnitude are what matter.
const ops = [
  { label: "L1 cache reference", ns: 0.5, tone: "green" },
  { label: "L2 cache reference", ns: 7, tone: "green" },
  { label: "Main memory reference", ns: 100, tone: "green" },
  { label: "Compress 1 KB", ns: 10_000, tone: "blue" },
  { label: "Send 2 KB over 1 Gbps", ns: 20_000, tone: "blue" },
  { label: "Read 1 MB from memory", ns: 250_000, tone: "blue" },
  { label: "Round trip in a data center", ns: 500_000, tone: "violet" },
  { label: "Disk seek", ns: 10_000_000, tone: "amber" },
  { label: "Read 1 MB from network", ns: 10_000_000, tone: "violet" },
  { label: "Read 1 MB from disk", ns: 30_000_000, tone: "amber" },
  { label: "Packet CA → Netherlands → CA", ns: 150_000_000, tone: "rose" },
];

function formatNs(ns) {
  if (ns < 1000) return `${ns} ns`;
  if (ns < 1e6) return `${ns / 1000} µs`;
  return `${ns / 1e6} ms`;
}

// If an L1 hit took one second, how long would everything else take?
function formatHuman(ns) {
  const seconds = ns / 0.5;
  if (seconds < 60) return `${seconds.toFixed(0)} s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} hours`;
  if (seconds < 86400 * 365) return `${(seconds / 86400).toFixed(0)} days`;
  return `${(seconds / (86400 * 365)).toFixed(1)} years`;
}

const maxLog = Math.log10(ops[ops.length - 1].ns / 0.5);

export default function LatencyLadder() {
  const [scale, setScale] = useState("real");

  return (
    <WidgetFrame
      title="Latency ladder"
      tag="Log scale"
      hint="Each bar is ten times longer per step on the scale. Switch to human scale to feel the gap."
      actions={
        <Segmented
          label="Time scale"
          value={scale}
          onChange={setScale}
          options={[
            { value: "real", label: "Real time" },
            { value: "human", label: "If L1 = 1 second" },
          ]}
        />
      }
    >
      <ul className="ladder">
        {ops.map((op, i) => (
          <li key={op.label}>
            <span className="ladder-label">{op.label}</span>
            <span className="ladder-track">
              <motion.span
                className={`ladder-bar tone-${op.tone}`}
                initial={{ width: 0 }}
                whileInView={{ width: `${Math.max(2, (Math.log10(op.ns / 0.5) / maxLog) * 100)}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              />
            </span>
            <span className="ladder-value">{scale === "real" ? formatNs(op.ns) : formatHuman(op.ns)}</span>
          </li>
        ))}
      </ul>
    </WidgetFrame>
  );
}
