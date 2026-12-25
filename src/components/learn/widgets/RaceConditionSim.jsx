import { useState } from "react";
import WidgetFrame from "./WidgetFrame.jsx";

// Two threads run `counter = counter + 1`, which compiles to load / add / store.
// You are the scheduler: pick which thread runs its next instruction.
const PLAIN = [
  { op: "load", text: "mov [counter] → eax" },
  { op: "add", text: "add 1 → eax" },
  { op: "store", text: "mov eax → [counter]" },
];
const LOCKED = [{ op: "lock", text: "lock(&m)" }, ...PLAIN, { op: "unlock", text: "unlock(&m)" }];

const fresh = () => ({
  counter: 0,
  lockOwner: null,
  threads: [
    { pc: 0, eax: null, blocked: false },
    { pc: 0, eax: null, blocked: false },
  ],
  log: [],
});

function stepThread(state, id, program) {
  const s = structuredClone(state);
  const t = s.threads[id];
  const ins = program[t.pc];
  if (!ins) return state;
  if (ins.op === "lock") {
    if (s.lockOwner !== null && s.lockOwner !== id) {
      t.blocked = true;
      s.log.push(`T${id + 1} tries lock(&m): held by T${s.lockOwner + 1}, so it waits.`);
      return s;
    }
    s.lockOwner = id;
    t.blocked = false;
    s.log.push(`T${id + 1} acquires the lock.`);
  } else if (ins.op === "load") {
    t.eax = s.counter;
    s.log.push(`T${id + 1} loads counter (${s.counter}) into its eax.`);
  } else if (ins.op === "add") {
    t.eax += 1;
    s.log.push(`T${id + 1} adds 1: its eax is now ${t.eax}.`);
  } else if (ins.op === "store") {
    s.counter = t.eax;
    s.log.push(`T${id + 1} stores ${t.eax} into counter.`);
  } else if (ins.op === "unlock") {
    s.lockOwner = null;
    s.threads.forEach((o) => {
      o.blocked = false;
    });
    s.log.push(`T${id + 1} releases the lock.`);
  }
  t.pc += 1;
  return s;
}

export default function RaceConditionSim() {
  const [locked, setLocked] = useState(false);
  const [state, setState] = useState(fresh);
  const program = locked ? LOCKED : PLAIN;
  const finished = state.threads.every((t) => t.pc >= program.length);

  const toggle = (v) => {
    setLocked(v);
    setState(fresh());
  };
  const run = (id) => setState((s) => stepThread(s, id, program));
  const replay = (order) => {
    let s = fresh();
    for (const id of order) s = stepThread(s, id, program);
    setState(s);
  };
  // Unlocked: both load before either stores. Locked: T2 tries to cut in and has to wait.
  const badOrder = locked ? [0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1] : [0, 0, 1, 1, 1, 0];
  const serial = [...Array(program.length).fill(0), ...Array(program.length).fill(1)];

  return (
    <WidgetFrame
      title="A race condition, one instruction at a time"
      tag="You schedule"
      hint="Both threads add 1 to a shared counter, so the right answer is 2. Each thread has its own eax register. Click a thread to run its next instruction, or replay the classic bad interleaving."
      actions={
        <>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => replay(badOrder)}>Replay a bad interleaving</button>
          <button type="button" className="btn btn-sm" onClick={() => replay(serial)}>Run T1, then T2</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => setState(fresh())}>Reset</button>
          <label className="net-check">
            <input type="checkbox" checked={locked} onChange={(e) => toggle(e.target.checked)} /> Protect it with a lock
          </label>
        </>
      }
    >
      <div className="race">
        {state.threads.map((t, id) => (
          <div key={id} className={`race-thread${t.blocked ? " is-blocked" : ""}`}>
            <div className="race-head">
              <strong>Thread {id + 1}</strong>
              <span>eax = <b>{t.eax ?? "–"}</b></span>
            </div>
            <ol className="race-code">
              {program.map((ins, k) => (
                <li key={k} className={k < t.pc ? "is-done" : k === t.pc ? "is-next" : undefined}><code>{ins.text}</code></li>
              ))}
            </ol>
            <button type="button" className="btn btn-sm btn-block" onClick={() => run(id)} disabled={t.pc >= program.length}>
              {t.pc >= program.length ? "Finished" : t.blocked ? "Retry lock" : "Run next instruction"}
            </button>
          </div>
        ))}
        <div className="race-shared">
          <span>Shared memory</span>
          <strong className={finished ? (state.counter === 2 ? "is-ok" : "is-bad") : undefined}>counter = {state.counter}</strong>
          {locked && <span className="race-lock">lock: {state.lockOwner === null ? "free" : `held by T${state.lockOwner + 1}`}</span>}
        </div>
      </div>
      <ol className="race-log" aria-live="polite">
        {state.log.length ? state.log.slice(-5).map((l, i) => <li key={state.log.length - 5 + i}>{l}</li>) : <li className="dns-empty">Nothing has run yet.</li>}
      </ol>
      <p className={`net-verdict${finished ? (state.counter === 2 ? " is-yes" : " is-no") : ""}`} role="status">
        {finished
          ? state.counter === 2
            ? "Correct: counter is 2. The critical section ran atomically."
            : `Lost update: counter is ${state.counter}, not 2. Both threads loaded the old value before either stored, so one increment overwrote the other.`
          : locked
            ? "With the lock, the load–add–store sequence is a critical section: the other thread can't enter until it's released."
            : "Any interleaving where both threads load before either stores loses an update. The result depends on timing: that's a race condition."}
      </p>
    </WidgetFrame>
  );
}
