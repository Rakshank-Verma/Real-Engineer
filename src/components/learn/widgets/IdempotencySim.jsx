import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

const KEY = "9f2c-71ab";

// Build the sequence of events for a scenario. `charge` marks a step where money actually moves.
function script(scenario, keyed) {
  const post = (n) => ({ lane: "client", text: keyed ? `POST /payments  Idempotency-Key: ${KEY}${n ? "  (retry)" : ""}` : `POST /payments${n ? "  (retry)" : ""}` });
  const charge = (n) => [
    { lane: "service", text: keyed ? `INSERT key ${KEY}: new, status = pending` : "No key: treat as a new payment" },
    { lane: "psp", text: `Charge card $40.00 → charge #${n}`, charge: true },
    { lane: "service", text: keyed ? `Save result under ${KEY}: succeeded` : "Record payment: succeeded" },
  ];
  const dedupe = { lane: "service", text: `Key ${KEY} already exists → return the saved result, no new charge`, dedupe: true };

  if (scenario === "happy") return [post(0), ...charge(1), { lane: "client", text: "200 OK: paid" }];
  if (scenario === "lost") {
    return [
      post(0),
      ...charge(1),
      { lane: "net", text: "Response lost on the way back: the client times out", bad: true },
      { lane: "client", text: "Didn't hear back. Retry the same request." },
      post(1),
      ...(keyed ? [dedupe] : charge(2)),
      { lane: "client", text: "200 OK: paid" },
    ];
  }
  return [
    post(0),
    { lane: "client", text: "User taps Pay again 200 ms later" },
    post(1),
    ...(keyed ? [{ lane: "service", text: `First INSERT ${KEY} wins; the second hits the unique constraint`, dedupe: true }, ...charge(1).slice(1)] : [...charge(1), ...charge(2)]),
    { lane: "client", text: "200 OK: paid" },
  ];
}

const laneLabel = { client: "Client", service: "Payment service", psp: "Payment provider", net: "Network" };

export default function IdempotencySim() {
  const [scenario, setScenario] = useState("lost");
  const [keyed, setKeyed] = useState(false);
  const [shown, setShown] = useState(0);
  const [running, setRunning] = useState(false);
  const steps = script(scenario, keyed);
  const visible = steps.slice(0, shown);
  const charges = visible.filter((s) => s.charge).length;
  const finished = shown >= steps.length;

  useEffect(() => {
    if (!running) return undefined;
    if (finished) {
      setRunning(false);
      return undefined;
    }
    const id = setTimeout(() => setShown((n) => n + 1), 750);
    return () => clearTimeout(id);
  }, [running, shown, finished]);

  function run() {
    setShown(0);
    setRunning(true);
  }

  function change(fn) {
    return (v) => {
      fn(v);
      setShown(0);
      setRunning(false);
    };
  }

  return (
    <WidgetFrame
      title="Retries without double charges"
      tag="Simulation"
      hint="Networks fail after the work is done, and users tap twice. Run each scenario with and without an idempotency key and count how many times the customer is charged."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={run} disabled={running}>{finished && shown ? "Run again" : "Pay $40"}</button>
          <label className="idem-toggle">
            <input type="checkbox" checked={keyed} onChange={(e) => change(setKeyed)(e.target.checked)} />
            Send an idempotency key
          </label>
        </>
      }
    >
      <Segmented
        label="Scenario"
        value={scenario}
        onChange={change(setScenario)}
        options={[
          { value: "happy", label: "Happy path" },
          { value: "lost", label: "Response lost, client retries" },
          { value: "double", label: "Double tap" },
        ]}
      />
      <div className="idem-grid">
        <ol className="idem-log">
          <AnimatePresence initial={false}>
            {visible.map((s, i) => (
              <motion.li
                key={`${scenario}${keyed}${i}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className={`idem-step lane-${s.lane}${s.charge ? " is-charge" : ""}${s.bad ? " is-bad" : ""}${s.dedupe ? " is-dedupe" : ""}`}
              >
                <span className="idem-lane">{laneLabel[s.lane]}</span>
                <span>{s.text}</span>
              </motion.li>
            ))}
          </AnimatePresence>
          {shown === 0 && <li className="idem-empty">Press Pay to start.</li>}
        </ol>
        <div className={`idem-result${finished && charges > 1 ? " is-bad" : finished && shown ? " is-ok" : ""}`} role="status">
          <span>Card charged</span>
          <strong>{charges}×</strong>
          <small>${(charges * 40).toFixed(2)} taken</small>
          {finished && shown > 0 && (
            <p>
              {charges > 1
                ? "Double charge. The retry looked like a brand-new payment."
                : scenario === "happy"
                  ? "Nothing went wrong, so no retry was needed."
                  : "Charged exactly once: the retry was recognised by its key."}
            </p>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}
