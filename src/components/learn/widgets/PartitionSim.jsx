import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

const KEYS = [
  { key: "user-17", tone: "blue" },
  { key: "user-42", tone: "green" },
  { key: "user-88", tone: "amber" },
  { key: "user-93", tone: "violet" },
];
const CONSUMER_TONES = ["blue", "green", "amber", "violet", "rose", "ink"];

function hash(s) {
  let h = 0;
  for (const ch of s) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return h;
}

const emptyLog = (p) => ({ partitions: Array.from({ length: p }, () => []), committed: Array(p).fill(0), seq: 0 });

// Round-robin assignment of partitions to the consumers in one group.
function assign(p, c) {
  return Array.from({ length: p }, (_, i) => i % c);
}

export default function PartitionSim() {
  const [p, setP] = useState(3);
  const [c, setC] = useState(2);
  const [log, setLog] = useState(() => emptyLog(3));
  const [auto, setAuto] = useState(false);
  const [note, setNote] = useState(null);
  const owner = assign(p, c);
  const logRef = useRef(log);
  logRef.current = log;

  function produce(key) {
    const part = key ? hash(key) % p : Math.floor(Math.random() * p);
    const tone = KEYS.find((k) => k.key === key)?.tone ?? "ink";
    setLog((l) => {
      const partitions = l.partitions.map((q, i) => (i === part ? [...q, { id: l.seq + 1, key: key ?? "no key", tone, offset: q.length }] : q));
      return { ...l, partitions, seq: l.seq + 1 };
    });
    setNote(key ? `${key} → hash(key) mod ${p} = partition ${part}. Every message for this key lands here, in order.` : `No key: the producer spread the message to partition ${part}.`);
  }

  function consume() {
    const l = logRef.current;
    const committed = l.committed.map((off, i) => Math.min(l.partitions[i].length, off + 1));
    const read = committed.reduce((n, off, i) => n + off - l.committed[i], 0);
    setLog({ ...l, committed });
    if (read === 0) setNote("Every consumer is caught up: nothing new to read.");
    else setNote(`Each consumer read up to one message from each partition it owns and committed the new offsets (${read} message${read > 1 ? "s" : ""}).`);
  }

  useEffect(() => {
    if (!auto) return undefined;
    const id = setInterval(() => {
      const k = KEYS[Math.floor(Math.random() * KEYS.length)].key;
      produce(k);
      setTimeout(consume, 500);
    }, 1400);
    return () => clearInterval(id);
    // produce/consume read the latest state through refs and setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, p]);

  function resize(nextP) {
    setP(nextP);
    setLog(emptyLog(nextP));
    setNote(`The topic now has ${nextP} partition${nextP > 1 ? "s" : ""}. Changing the count changes which partition each key maps to.`);
  }

  function regroup(nextC) {
    setC(nextC);
    setNote(nextC > p ? `Rebalanced: ${nextC} consumers but only ${p} partitions, so ${nextC - p} consumer${nextC - p > 1 ? "s sit" : " sits"} idle.` : `Rebalanced: ${p} partitions shared by ${nextC} consumer${nextC > 1 ? "s" : ""}.`);
  }

  const lag = log.partitions.reduce((n, q, i) => n + q.length - log.committed[i], 0);

  return (
    <WidgetFrame
      title="Partitions and consumer groups"
      tag="Simulation"
      hint="Produce messages with a key, then consume. Watch per-key ordering, committed offsets, and what happens when the consumer group has more members than the topic has partitions."
      actions={
        <>
          {KEYS.map((k) => (
            <button type="button" key={k.key} className={`btn btn-ghost btn-sm mq-key tone-${k.tone}`} onClick={() => produce(k.key)}>
              <span className="mq-dot" aria-hidden="true" /> {k.key}
            </button>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => produce(null)}>No key</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={consume}>Consume</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => setAuto((a) => !a)}>{auto ? "Stop auto" : "Auto run"}</button>
        </>
      }
    >
      <div className="mq-controls">
        <Slider label="Partitions in the topic" min={1} max={4} value={p} onChange={resize} />
        <Slider label="Consumers in the group" min={1} max={5} value={c} onChange={regroup} />
        <div className="mq-lag"><span>Consumer lag</span><strong>{lag}</strong></div>
      </div>
      <div className="mq-board">
        {log.partitions.map((q, i) => (
          <div className="mq-partition" key={i}>
            <div className="mq-part-head">
              <strong>Partition {i}</strong>
              <span className={`mq-owner tone-${CONSUMER_TONES[owner[i]]}`}>Consumer {owner[i] + 1}</span>
            </div>
            <ol className="mq-log">
              <AnimatePresence initial={false}>
                {q.slice(-9).map((m) => (
                  <motion.li
                    key={m.id}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`mq-msg tone-${m.tone}${m.offset < log.committed[i] ? " is-read" : ""}`}
                    title={`offset ${m.offset} · ${m.key}`}
                  >
                    <span>{m.offset}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
              {q.length === 0 && <li className="mq-empty">empty</li>}
            </ol>
            <span className="mq-offset">committed offset: {log.committed[i]} / {q.length}</span>
          </div>
        ))}
      </div>
      <div className="mq-consumers">
        {Array.from({ length: c }, (_, i) => {
          const owns = owner.map((o, part) => (o === i ? part : null)).filter((x) => x !== null);
          return (
            <span key={i} className={`mq-consumer tone-${CONSUMER_TONES[i]}${owns.length ? "" : " is-idle"}`}>
              Consumer {i + 1}: {owns.length ? `partition ${owns.join(", ")}` : "idle"}
            </span>
          );
        })}
      </div>
      <p className="mq-note" aria-live="polite">{note ?? "Pick a key to produce your first message."}</p>
    </WidgetFrame>
  );
}
