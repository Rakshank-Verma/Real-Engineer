import { useRef, useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

const SERVERS = [
  { id: 0, name: "S1", capacity: 8, weight: 1 },
  { id: 1, name: "S2", capacity: 8, weight: 1 },
  { id: 2, name: "S3", capacity: 16, weight: 2 },
  { id: 3, name: "S4", capacity: 8, weight: 1 },
];
const CLIENTS = ["A", "B", "C", "D", "E", "F", "G", "H"];
// Client A is a heavy user: 40% of all traffic. Matters for IP hashing.
const pickClient = () => (Math.random() < 0.4 ? 0 : 1 + Math.floor(Math.random() * 7));
// Mostly short requests with a heavy tail.
const duration = () => (Math.random() < 0.8 ? 2 + Math.floor(Math.random() * 4) : 14 + Math.floor(Math.random() * 14));
const HEALTH_FAILS_TO_EJECT = 3;

const ALGOS = [
  { value: "rr", label: "Round robin" },
  { value: "wrr", label: "Weighted RR" },
  { value: "lc", label: "Least connections" },
  { value: "p2c", label: "Power of 2 choices" },
  { value: "hash", label: "IP hash" },
];

const fresh = () => ({
  tick: 0,
  active: SERVERS.map(() => []), // remaining ticks of each in-flight request
  served: SERVERS.map(() => 0),
  errors: 0,
  overloadTicks: SERVERS.map(() => 0),
  healthFails: 0,
  ejected: false,
  last: null,
});

export default function LoadBalancerSim() {
  const [algo, setAlgo] = useState("rr");
  const [rate, setRate] = useState(5);
  const [down, setDown] = useState(false);
  const [s, setS] = useState(fresh);
  const [playing, setPlaying] = useState(true);
  const rr = useRef(0);

  function choose(state, client) {
    const healthy = SERVERS.filter((sv) => !(state.ejected && sv.id === 1));
    const load = (sv) => state.active[sv.id].length;
    switch (algo) {
      case "wrr": {
        const wheel = healthy.flatMap((sv) => Array(sv.weight).fill(sv));
        const pick = wheel[rr.current % wheel.length];
        rr.current += 1;
        return pick.id;
      }
      case "lc":
        return healthy.reduce((best, sv) => (load(sv) / sv.weight < load(best) / best.weight ? sv : best)).id;
      case "p2c": {
        const a = healthy[Math.floor(Math.random() * healthy.length)];
        let b = healthy[Math.floor(Math.random() * healthy.length)];
        if (healthy.length > 1) while (b === a) b = healthy[Math.floor(Math.random() * healthy.length)];
        return load(a) / a.weight <= load(b) / b.weight ? a.id : b.id;
      }
      case "hash":
        return healthy[(client * 7 + 3) % healthy.length].id;
      default: {
        const pick = healthy[rr.current % healthy.length];
        rr.current += 1;
        return pick.id;
      }
    }
  }

  const ref = useTicker(() => {
    // Read the latest state through the closure (the ticker always calls the newest callback).
    const active = s.active.map((list) => list.map((r) => r - 1).filter((r) => r > 0));
    const served = [...s.served];
    let { errors, healthFails, ejected } = s;
    // Health checks every tick: S2 fails while it's down; ejected after a few failures.
    if (down) {
      healthFails += 1;
      if (healthFails >= HEALTH_FAILS_TO_EJECT) ejected = true;
    } else {
      healthFails = 0;
      ejected = false;
    }
    const state = { ...s, active, ejected };
    let last = null;
    const arrivals = Math.max(0, Math.round(rate + (Math.random() - 0.5) * 2));
    for (let k = 0; k < arrivals; k += 1) {
      const client = pickClient();
      const target = choose(state, client);
      last = { client, target };
      if (down && target === 1) {
        errors += 1; // sent to a dead server before health checks caught it
        continue;
      }
      active[target].push(duration());
      served[target] += 1;
    }
    const overloadTicks = s.overloadTicks.map((n, i) => n + (active[i].length > SERVERS[i].capacity ? 1 : 0));
    setS({ tick: s.tick + 1, active, served, errors, overloadTicks, healthFails, ejected, last });
  }, 400, playing);

  const loads = s.active.map((a) => a.length);
  const util = loads.map((l, i) => l / SERVERS[i].capacity);
  const liveUtil = util.filter((_, i) => !(s.ejected && i === 1));
  const avg = liveUtil.reduce((a, b) => a + b, 0) / (liveUtil.length || 1);
  const imbalance = avg > 0 ? Math.max(...liveUtil) / avg : 1;

  return (
    <WidgetFrame
      title="Load-balancing algorithms"
      tag="Simulation"
      hint="Requests arrive with random durations (a few are very long). S3 has double capacity. Client A sends 40% of traffic. Compare how evenly each algorithm spreads load, then take S2 down and watch the health checks."
      actions={
        <>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>{playing ? "Pause" : "Play"}</button>
          <button type="button" className={`btn btn-ghost btn-sm${down ? " is-on" : ""}`} onClick={() => setDown((d) => !d)} aria-pressed={down}>{down ? "Bring S2 back" : "Take S2 down"}</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => { setS(fresh()); rr.current = 0; }}>Reset stats</button>
        </>
      }
    >
      <div className="net-toolbar">
        <Segmented label="Algorithm" value={algo} onChange={(v) => { setAlgo(v); setS(fresh()); rr.current = 0; }} options={ALGOS} />
      </div>
      <div className="net-controls">
        <Slider label="New requests per tick" min={1} max={10} value={rate} onChange={setRate} />
      </div>
      <div ref={ref} className="lb-board">
        <div className="lb-lb">
          <strong>Load balancer</strong>
          <span>{ALGOS.find((a) => a.value === algo).label}</span>
          {s.last && <em>last: client {CLIENTS[s.last.client]} → {SERVERS[s.last.target].name}</em>}
        </div>
        <div className="lb-servers">
          {SERVERS.map((sv, i) => {
            const isDown = down && i === 1;
            const ejected = s.ejected && i === 1;
            const pct = Math.min(1.5, util[i]);
            return (
              <div key={sv.id} className={`lb-server${isDown ? " is-down" : ""}${ejected ? " is-ejected" : ""}${util[i] > 1 ? " is-over" : ""}`}>
                <div className="lb-server-head">
                  <strong>{sv.name}</strong>
                  <span>{isDown ? (ejected ? "ejected" : "failing checks…") : `cap ${sv.capacity}`}</span>
                </div>
                <div className="lb-meter" aria-label={`${sv.name}: ${loads[i]} in flight of ${sv.capacity}`}>
                  <span style={{ height: `${(pct / 1.5) * 100}%` }} />
                  <i style={{ bottom: `${(1 / 1.5) * 100}%` }} />
                </div>
                <div className="lb-nums">
                  <span><b>{loads[i]}</b> in flight</span>
                  <span>{s.served[i]} served</span>
                  <span>{s.tick ? Math.round((s.overloadTicks[i] / s.tick) * 100) : 0}% time over capacity</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <dl className="net-kv">
        <div><dt>Imbalance (max ÷ mean utilisation)</dt><dd>{imbalance.toFixed(2)}×</dd></div>
        <div><dt>Errors (sent to a dead server)</dt><dd>{s.errors}</dd></div>
        <div><dt>Ticks</dt><dd>{s.tick}</dd></div>
      </dl>
      <p className="net-note" aria-live="polite">
        {algo === "rr" && "Round robin ignores both capacity and request length: the big server is underused and long requests pile up unevenly."}
        {algo === "wrr" && "Weights fix the capacity mismatch (S3 gets twice the share), but long requests still cluster by chance."}
        {algo === "lc" && "Least connections reacts to actual load, so long-running requests stop piling onto one server."}
        {algo === "p2c" && "Two random picks and the less loaded wins: nearly as even as least connections, with no global state."}
        {algo === "hash" && "IP hash gives affinity, but heavy client A always lands on the same server, so that server runs hot."}
        {down && (s.ejected ? " S2 is ejected after failing 3 health checks; traffic flows to the others." : " S2 is down but still receiving traffic until health checks catch it.")}
      </p>
    </WidgetFrame>
  );
}
