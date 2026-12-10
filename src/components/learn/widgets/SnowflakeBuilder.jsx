import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

// Twitter's published custom epoch: 2010-11-04T01:42:54.657Z.
const EPOCH = 1288834974657n;

const fields = [
  { key: "sign", label: "Sign", bits: 1, tone: "ink" },
  { key: "time", label: "Timestamp (ms since epoch)", bits: 41, tone: "blue" },
  { key: "dc", label: "Datacenter", bits: 5, tone: "violet" },
  { key: "machine", label: "Machine", bits: 5, tone: "green" },
  { key: "seq", label: "Sequence", bits: 12, tone: "amber" },
];

export default function SnowflakeBuilder() {
  const [dc, setDc] = useState(3);
  const [machine, setMachine] = useState(17);
  const [ids, setIds] = useState([]);
  const state = useRef({ lastMs: -1n, seq: 0n });

  function nextId() {
    const ms = BigInt(Date.now()) - EPOCH;
    const s = state.current;
    if (ms === s.lastMs) s.seq = (s.seq + 1n) & 4095n;
    else s.seq = 0n;
    s.lastMs = ms;
    const id = (ms << 22n) | (BigInt(dc) << 17n) | (BigInt(machine) << 12n) | s.seq;
    return { id, parts: { sign: 0n, time: ms, dc: BigInt(dc), machine: BigInt(machine), seq: s.seq } };
  }

  function generate(count) {
    const batch = Array.from({ length: count }, nextId);
    setIds((prev) => [...batch.reverse(), ...prev].slice(0, 6));
  }

  const latest = ids[0];
  const bits = latest ? latest.id.toString(2).padStart(64, "0") : "0".repeat(64);
  let offset = 0;

  return (
    <WidgetFrame
      title="Snowflake ID generator"
      tag="Live"
      hint="Generate IDs and see the 64 bits split into fields. Burst several in the same millisecond to see the sequence number count up."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => generate(1)}>Generate ID</button>
          <button type="button" className="btn btn-ghost" onClick={() => generate(5)}>Burst ×5 (same ms)</button>
        </>
      }
    >
      <div className="sf-controls">
        <Slider label="Datacenter ID (0–31)" min={0} max={31} value={dc} onChange={setDc} />
        <Slider label="Machine ID (0–31)" min={0} max={31} value={machine} onChange={setMachine} />
      </div>

      <div className="sf-bits" aria-label="64-bit layout">
        {fields.map((f) => {
          const slice = bits.slice(offset, offset + f.bits);
          offset += f.bits;
          return (
            <div className={`sf-field tone-${f.tone}`} key={f.key} style={{ flexGrow: f.bits }}>
              <span className="sf-field-bits">{slice}</span>
              <span className="sf-field-label">{f.label} · {f.bits}</span>
              <span className="sf-field-value">{latest ? latest.parts[f.key].toString() : "–"}</span>
            </div>
          );
        })}
      </div>

      <ul className="sf-list">
        <AnimatePresence initial={false}>
          {ids.map(({ id, parts }) => (
            <motion.li
              key={id.toString()}
              layout
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
            >
              <code>{id.toString()}</code>
              <span>{new Date(Number(parts.time + EPOCH)).toISOString().slice(11, 23)} · seq {parts.seq.toString()}</span>
            </motion.li>
          ))}
        </AnimatePresence>
        {ids.length === 0 && <li className="sf-empty">No IDs yet. Generate one.</li>}
      </ul>
    </WidgetFrame>
  );
}
