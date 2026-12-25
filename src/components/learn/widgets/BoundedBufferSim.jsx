import { useState } from "react";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

// The producer/consumer (bounded buffer) problem solved with two counting semaphores
// and a mutex. Producers wait on `empty`, consumers wait on `full`.
const fresh = (size) => ({ buffer: [], empty: size, full: 0, waitingP: 0, waitingC: 0, produced: 0, consumed: 0, next: 1, log: [] });

function produce(s, size) {
  if (s.empty === 0) return { ...s, waitingP: s.waitingP + 1, log: [...s.log, "Producer: sem_wait(&empty) blocks: the buffer is full."] };
  const item = s.next;
  let n = { ...s, empty: s.empty - 1, buffer: [...s.buffer, item], produced: s.produced + 1, next: s.next + 1, log: [...s.log, `Producer puts item ${item}, then sem_post(&full).`] };
  if (n.waitingC > 0) n = consume({ ...n, waitingC: n.waitingC - 1, full: n.full + 1 }, size, true);
  else n.full += 1;
  return n;
}

function consume(s, size, woken = false) {
  if (s.full === 0) return { ...s, waitingC: s.waitingC + 1, log: [...s.log, "Consumer: sem_wait(&full) blocks: the buffer is empty."] };
  const [item, ...rest] = s.buffer;
  let n = { ...s, full: s.full - 1, buffer: rest, consumed: s.consumed + 1, log: [...s.log, `${woken ? "A sleeping consumer wakes and takes" : "Consumer takes"} item ${item}, then sem_post(&empty).`] };
  if (n.waitingP > 0) n = produce({ ...n, waitingP: n.waitingP - 1, empty: n.empty + 1 }, size);
  else n.empty += 1;
  return n;
}

export default function BoundedBufferSim() {
  const [size, setSize] = useState(4);
  const [s, setS] = useState(() => fresh(4));
  const [auto, setAuto] = useState(false);
  const [pRate, setPRate] = useState(60);
  const [cRate, setCRate] = useState(40);

  const ref = useTicker(() => {
    let n = s;
    if (Math.random() * 100 < pRate) n = produce(n, size);
    if (Math.random() * 100 < cRate) n = consume(n, size);
    if (n.log.length > 40) n = { ...n, log: n.log.slice(-40) };
    setS(n);
  }, 600, auto);

  const resize = (v) => {
    setSize(v);
    setS(fresh(v));
  };

  return (
    <div ref={ref}>
      <WidgetFrame
        title="Producer / consumer with semaphores"
        tag="Simulation"
        hint="Producers add items to a fixed-size buffer; consumers remove them. empty counts free slots, full counts filled slots, and a mutex (not shown) protects the buffer itself."
        actions={
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setS(produce(s, size))}>Produce</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setS(consume(s, size))}>Consume</button>
            <button type="button" className="btn btn-sm" onClick={() => setAuto((a) => !a)}>{auto ? "Stop auto" : "Run automatically"}</button>
            <button type="button" className="btn btn-text btn-sm" onClick={() => setS(fresh(size))}>Reset</button>
          </>
        }
      >
        <div className="net-controls">
          <Slider label="Buffer slots" min={1} max={8} value={size} onChange={resize} />
          {auto && <Slider label="Producer speed" min={0} max={100} step={10} value={pRate} onChange={setPRate} format={(v) => `${v}%`} />}
          {auto && <Slider label="Consumer speed" min={0} max={100} step={10} value={cRate} onChange={setCRate} format={(v) => `${v}%`} />}
        </div>
        <div className="bb">
          <div className={`bb-side${s.waitingP ? " is-waiting" : ""}`}>
            <strong>Producers</strong>
            <span>{s.waitingP ? `${s.waitingP} asleep on empty` : "running"}</span>
          </div>
          <div className="bb-buffer" role="img" aria-label={`Buffer: ${s.buffer.length} of ${size} slots full`}>
            {Array.from({ length: size }, (_, i) => (
              <span key={i} className={`bb-slot${s.buffer[i] !== undefined ? " is-full" : ""}`}>{s.buffer[i] ?? ""}</span>
            ))}
          </div>
          <div className={`bb-side${s.waitingC ? " is-waiting" : ""}`}>
            <strong>Consumers</strong>
            <span>{s.waitingC ? `${s.waitingC} asleep on full` : "running"}</span>
          </div>
        </div>
        <dl className="net-kv">
          <div><dt>sem empty</dt><dd>{s.empty}</dd></div>
          <div><dt>sem full</dt><dd>{s.full}</dd></div>
          <div><dt>Produced / consumed</dt><dd>{s.produced} / {s.consumed}</dd></div>
        </dl>
        <ol className="race-log" aria-live="polite">
          {s.log.length ? s.log.slice(-4).map((l, i) => <li key={`${s.log.length}-${i}`}>{l}</li>) : <li className="dns-empty">Press Produce or Consume.</li>}
        </ol>
        <p className="net-note">
          empty + full always equals the number of slots. A producer that finds empty = 0 sleeps instead of spinning, and the consumer that frees a slot wakes it. Acquire the mutex inside the semaphore waits, never outside, or a sleeping thread holding the mutex deadlocks everyone.
        </p>
      </WidgetFrame>
    </div>
  );
}
