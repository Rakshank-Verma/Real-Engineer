import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

// Two guests try to book the last room at the same moment. Each strategy is a scripted
// interleaving of their database operations; `db` is the inventory row after each step.
const scripts = {
  none: {
    label: "No protection",
    steps: [
      { who: "A", sql: "SELECT total, reserved FROM inventory", note: "reads reserved = 99 of 100", db: { reserved: 99, version: 1, bookings: 0 } },
      { who: "B", sql: "SELECT total, reserved FROM inventory", note: "also reads reserved = 99", db: { reserved: 99, version: 1, bookings: 0 } },
      { who: "A", sql: "-- app: 99 + 1 ≤ 100, room available", note: "check passes", db: { reserved: 99, version: 1, bookings: 0 } },
      { who: "B", sql: "-- app: 99 + 1 ≤ 100, room available", note: "check passes too", db: { reserved: 99, version: 1, bookings: 0 } },
      { who: "A", sql: "UPDATE inventory SET reserved = 100", note: "commits a reservation", db: { reserved: 100, version: 1, bookings: 1 } },
      { who: "B", sql: "UPDATE inventory SET reserved = 100", note: "overwrites with the same value and commits", db: { reserved: 100, version: 1, bookings: 2 } },
    ],
    outcome: { ok: false, text: "Two reservations, one room. The counter says 100, but 101 guests hold a booking: a lost update." },
  },
  pessimistic: {
    label: "Pessimistic lock",
    steps: [
      { who: "A", sql: "SELECT … FOR UPDATE", note: "reads 99 and locks the row", db: { reserved: 99, version: 1, bookings: 0, lock: "A" } },
      { who: "B", sql: "SELECT … FOR UPDATE", note: "blocked: waits for A's lock", wait: true, db: { reserved: 99, version: 1, bookings: 0, lock: "A" } },
      { who: "A", sql: "UPDATE inventory SET reserved = 100; COMMIT", note: "books and releases the lock", db: { reserved: 100, version: 1, bookings: 1 } },
      { who: "B", sql: "(lock granted) reads reserved = 100", note: "now sees the new value", db: { reserved: 100, version: 1, bookings: 1, lock: "B" } },
      { who: "B", sql: "-- app: 100 + 1 > 100; ROLLBACK", note: "sold out, rejected", fail: true, db: { reserved: 100, version: 1, bookings: 1 } },
    ],
    outcome: { ok: true, text: "Correct, but B waited while holding a connection. Under heavy contention, locks queue up, and lock order mistakes can deadlock." },
  },
  optimistic: {
    label: "Optimistic (version)",
    steps: [
      { who: "A", sql: "SELECT reserved, version", note: "reads 99, version 1", db: { reserved: 99, version: 1, bookings: 0 } },
      { who: "B", sql: "SELECT reserved, version", note: "reads 99, version 1", db: { reserved: 99, version: 1, bookings: 0 } },
      { who: "A", sql: "UPDATE … SET reserved = 100, version = 2 WHERE version = 1", note: "1 row updated, booked", db: { reserved: 100, version: 2, bookings: 1 } },
      { who: "B", sql: "UPDATE … SET reserved = 100, version = 2 WHERE version = 1", note: "0 rows updated: someone changed it first", fail: true, db: { reserved: 100, version: 2, bookings: 1 } },
      { who: "B", sql: "retry: SELECT reserved, version", note: "reads 100, version 2: sold out", fail: true, db: { reserved: 100, version: 2, bookings: 1 } },
    ],
    outcome: { ok: true, text: "Correct with no locks held. Great when conflicts are rare; when many guests chase the same room, most attempts fail and retry." },
  },
  constraint: {
    label: "Database constraint",
    steps: [
      { who: "A", sql: "UPDATE … SET reserved = reserved + 1", note: "100 ≤ total: allowed", db: { reserved: 100, version: 1, bookings: 1 } },
      { who: "B", sql: "UPDATE … SET reserved = reserved + 1", note: "101 > total violates CHECK (reserved <= total)", fail: true, db: { reserved: 100, version: 1, bookings: 1 } },
      { who: "B", sql: "ROLLBACK", note: "the guest is told the room is gone", fail: true, db: { reserved: 100, version: 1, bookings: 1 } },
    ],
    outcome: { ok: true, text: "Correct and simple: the database enforces the rule itself. It's like optimistic locking, but the rule lives in the schema, which not every datastore supports." },
  },
};

export default function BookingRaceSim() {
  const [strategy, setStrategy] = useState("none");
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const script = scripts[strategy];
  const done = at >= script.steps.length;
  const db = at === 0 ? { reserved: 99, version: 1, bookings: 0 } : script.steps[at - 1].db;

  useEffect(() => {
    if (!playing) return undefined;
    if (done) {
      setPlaying(false);
      return undefined;
    }
    const id = setTimeout(() => setAt((n) => n + 1), 1100);
    return () => clearTimeout(id);
  }, [playing, at, done]);

  function pick(next) {
    setStrategy(next);
    setAt(0);
    setPlaying(false);
  }

  return (
    <WidgetFrame
      title="The last room: a race"
      tag="Simulation"
      hint="Guests A and B press Book at the same instant for the hotel's last free room (99 of 100 reserved). Pick a concurrency strategy and step through how their database operations interleave."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={() => { if (done) setAt(0); setPlaying(true); }} disabled={playing}>{done ? "Replay" : at ? "Continue" : "Play"}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setAt((n) => Math.min(script.steps.length, n + 1))} disabled={done || playing}>Step</button>
          <button type="button" className="btn btn-text" onClick={() => { setAt(0); setPlaying(false); }}>Reset</button>
        </>
      }
    >
      <Segmented label="Concurrency strategy" value={strategy} onChange={pick} options={Object.entries(scripts).map(([value, s]) => ({ value, label: s.label }))} />
      <div className="race-grid">
        <ol className="race-steps">
          {script.steps.map((step, i) => (
            <motion.li
              key={`${strategy}${i}`}
              className={`race-step is-${step.who.toLowerCase()}${i < at ? " is-done" : ""}${i === at - 1 ? " is-current" : ""}${step.fail ? " is-fail" : ""}${step.wait ? " is-wait" : ""}`}
              initial={false}
              animate={{ opacity: i < at ? 1 : 0.35 }}
            >
              <span className="race-who">{step.who}</span>
              <code>{step.sql}</code>
              <small>{step.note}</small>
            </motion.li>
          ))}
        </ol>
        <div className="race-db">
          <span className="race-db-title">room_type_inventory</span>
          <dl>
            <div><dt>total_inventory</dt><dd>100</dd></div>
            <div><dt>total_reserved</dt><dd><motion.span key={db.reserved} initial={{ scale: 1.3 }} animate={{ scale: 1 }}>{db.reserved}</motion.span></dd></div>
            {strategy === "optimistic" && <div><dt>version</dt><dd>{db.version}</dd></div>}
            <div><dt>row lock</dt><dd>{db.lock ? `held by ${db.lock}` : "none"}</dd></div>
          </dl>
          <div className={`race-bookings${db.bookings > 1 ? " is-bad" : ""}`}>
            <span>Confirmed bookings for the last room</span>
            <strong>{db.bookings}</strong>
          </div>
        </div>
      </div>
      {done && (
        <motion.p className={`race-outcome${script.outcome.ok ? " is-ok" : " is-bad"}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} role="status">
          {script.outcome.text}
        </motion.p>
      )}
    </WidgetFrame>
  );
}
