import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

const OPENING = { A: 100, B: 50, C: 0 };
const COMMANDS = [
  { from: "A", to: "B", amount: 30 },
  { from: "B", to: "C", amount: 20 },
  { from: "C", to: "A", amount: 15 },
  { from: "A", to: "C", amount: 200 },
];

function apply(state, e) {
  return { ...state, [e.from]: state[e.from] - e.amount, [e.to]: state[e.to] + e.amount };
}

function replay(events, upTo, snapshot) {
  const base = snapshot && snapshot.version <= upTo ? snapshot : { version: 0, state: OPENING };
  return { state: events.slice(base.version, upTo).reduce(apply, base.state), replayed: upTo - base.version, from: base.version };
}

export default function EventSourcingSim() {
  const [events, setEvents] = useState([]);
  const [version, setVersion] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const [rejected, setRejected] = useState(null);

  const latest = replay(events, events.length, snapshot).state;
  const view = replay(events, version, snapshot);
  const atHead = version === events.length;

  // Commands are validated against the current state; only valid ones become events.
  function send(cmd) {
    if (latest[cmd.from] < cmd.amount) {
      setRejected(`Rejected: ${cmd.from} has $${latest[cmd.from]}, can't send $${cmd.amount}. No event written; state unchanged.`);
      return;
    }
    const next = [...events, { ...cmd, seq: events.length + 1 }];
    setEvents(next);
    setVersion(next.length);
    setRejected(null);
  }

  function reset() {
    setEvents([]);
    setVersion(0);
    setSnapshot(null);
    setRejected(null);
  }

  return (
    <WidgetFrame
      title="Event sourcing a wallet"
      tag="Simulation"
      hint="Commands are requests that may be rejected. Accepted ones become immutable events in a log, and balances are just a fold over that log. Drag the slider to rebuild the state at any point in history."
      actions={
        <>
          {COMMANDS.map((c) => (
            <button type="button" key={`${c.from}${c.to}${c.amount}`} className="btn btn-ghost btn-sm" onClick={() => send(c)}>
              {c.from} → {c.to} ${c.amount}
            </button>
          ))}
          <button type="button" className="btn btn-text btn-sm" onClick={() => setSnapshot({ version: events.length, state: latest })} disabled={events.length === 0}>Take snapshot</button>
          <button type="button" className="btn btn-text btn-sm" onClick={reset}>Reset</button>
        </>
      }
    >
      <div className="es-grid">
        <div className="es-col">
          <span className="es-title">Event log (append-only)</span>
          <ol className="es-log">
            <li className={`es-event is-opening${version >= 0 ? " is-applied" : ""}`}>
              <span>0</span> Opening balances A $100 · B $50 · C $0
            </li>
            <AnimatePresence initial={false}>
              {events.map((e) => (
                <motion.li key={e.seq} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className={`es-event${e.seq <= version ? " is-applied" : ""}${snapshot?.version === e.seq ? " is-snapshot" : ""}`}>
                  <span>{e.seq}</span> TransferCompleted {e.from} → {e.to} ${e.amount}
                  {snapshot?.version === e.seq && <em>snapshot</em>}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          <Slider label="Rebuild state at version" min={0} max={events.length} value={version} onChange={setVersion} format={(v) => (v === events.length ? `${v} (latest)` : v)} />
        </div>
        <div className="es-col">
          <span className="es-title">{atHead ? "Current balances" : `Balances as of version ${version}`}</span>
          <div className="es-balances">
            {Object.entries(view.state).map(([acct, bal]) => (
              <div key={acct} className="es-balance">
                <span>Account {acct}</span>
                <motion.strong key={`${acct}${bal}`} initial={{ scale: 1.2 }} animate={{ scale: 1 }}>${bal}</motion.strong>
              </div>
            ))}
          </div>
          <p className="es-replay">
            Replayed <strong>{view.replayed}</strong> event{view.replayed === 1 ? "" : "s"}
            {view.from > 0 ? ` on top of the snapshot at version ${view.from}` : " from the opening balances"}.
            Total money is always ${Object.values(view.state).reduce((a, b) => a + b, 0)}.
          </p>
          {rejected && <p className="es-rejected" role="status">{rejected}</p>}
        </div>
      </div>
    </WidgetFrame>
  );
}
