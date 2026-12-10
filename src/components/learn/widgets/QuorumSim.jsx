import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

const LAG_MS = 3500; // how long the slowest replicas take to catch up

export default function QuorumSim() {
  const [n, setN] = useState(3);
  const [w, setW] = useState(2);
  const [r, setR] = useState(2);
  const [latest, setLatest] = useState(1);
  const [versions, setVersions] = useState([1, 1, 1]);
  const [op, setOp] = useState(null); // { kind, set: [], result }
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function resize(nextN) {
    timers.current.forEach(clearTimeout);
    setN(nextN);
    setW((x) => Math.min(x, nextN));
    setR((x) => Math.min(x, nextN));
    setVersions(Array(nextN).fill(latest));
    setOp(null);
  }

  function write() {
    const v = latest + 1;
    setLatest(v);
    // The first W replicas acknowledge immediately; the rest catch up later.
    setVersions((vs) => vs.map((old, i) => (i < w ? v : old)));
    setOp({ kind: "write", set: Array.from({ length: w }, (_, i) => i), version: v });
    const id = setTimeout(() => setVersions((vs) => vs.map((old) => Math.max(old, v))), LAG_MS);
    timers.current.push(id);
  }

  function read() {
    // Worst case: the read lands on the replicas furthest from the write set.
    const set = Array.from({ length: r }, (_, i) => n - 1 - i);
    const seen = Math.max(...set.map((i) => versions[i]));
    setOp({ kind: "read", set, result: seen, fresh: seen === latest });
  }

  const strong = w + r > n;
  const width = 560;
  const gap = width / (n + 1);

  return (
    <WidgetFrame
      title="Quorum explorer"
      tag="Simulation"
      hint="Write a new version, then read straight away. The read goes to the replicas least likely to have the write. Does it see the new value?"
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={write}>Write v{latest + 1}</button>
          <button type="button" className="btn btn-ghost" onClick={read}>Read now</button>
          <button type="button" className="btn btn-text" onClick={() => { setW(Math.ceil((n + 1) / 2)); setR(Math.floor(n / 2) + 1); }}>Majority quorum</button>
        </>
      }
    >
      <div className="quorum-grid">
        <div className="quorum-controls">
          <Slider label="Replicas (N)" min={1} max={7} value={n} onChange={resize} />
          <Slider label="Write acks needed (W)" min={1} max={n} value={w} onChange={setW} />
          <Slider label="Read replies needed (R)" min={1} max={n} value={r} onChange={setR} />
          <div className={`quorum-verdict${strong ? " is-strong" : ""}`}>
            <strong>W + R = {w + r} {strong ? ">" : "≤"} N = {n}</strong>
            <span>
              {strong
                ? "Every read set overlaps every write set, so a read always reaches at least one up-to-date replica."
                : "A read can miss every replica that took the write. Expect stale reads until replication catches up."}
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${width} 220`} className="quorum-svg" role="img" aria-label={`Coordinator and ${n} replicas`}>
          <g transform={`translate(${width / 2} 34)`}>
            <rect x="-62" y="-20" width="124" height="40" rx="8" className="quorum-coord" />
            <text y="5" textAnchor="middle" className="quorum-coord-text">Coordinator</text>
          </g>
          {versions.map((v, i) => {
            const x = gap * (i + 1);
            const inSet = op?.set.includes(i);
            return (
              <g key={i}>
                <path
                  d={`M${width / 2},54 C${width / 2},110 ${x},100 ${x},150`}
                  className={`quorum-line${inSet ? ` is-${op.kind}` : ""}`}
                />
                {inSet && (
                  <motion.circle
                    key={`${op.kind}-${op.version ?? op.result}-${i}-${latest}`}
                    r="5"
                    className={`quorum-packet is-${op.kind}`}
                    initial={{ cx: width / 2, cy: 54, opacity: 1 }}
                    animate={{ cx: x, cy: 150, opacity: [1, 1, 0] }}
                    transition={{ duration: 0.7, ease: "easeInOut" }}
                  />
                )}
                <motion.g animate={{ y: inSet ? -3 : 0 }}>
                  <rect
                    x={x - 30}
                    y="150"
                    width="60"
                    height="46"
                    rx="8"
                    className={`quorum-node${v === latest ? " is-fresh" : " is-stale"}${inSet ? ` in-${op.kind}` : ""}`}
                  />
                  <text x={x} y="170" textAnchor="middle" className="quorum-node-label">R{i + 1}</text>
                  <text x={x} y="187" textAnchor="middle" className="quorum-node-version">v{v}</text>
                </motion.g>
              </g>
            );
          })}
        </svg>
      </div>
      {op?.kind === "read" && (
        <motion.p
          key={`${op.result}-${op.set.join()}`}
          className={`quorum-result${op.fresh ? " is-fresh" : ""}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          role="status"
        >
          Read returned <strong>v{op.result}</strong>: {op.fresh ? "the latest value." : `stale. The latest is v${latest}.`}
        </motion.p>
      )}
    </WidgetFrame>
  );
}
