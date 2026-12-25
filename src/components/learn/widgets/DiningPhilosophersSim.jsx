import { useState } from "react";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

// Five philosophers, five forks. Each needs both neighbouring forks to eat.
const N = 5;
const fresh = () => ({ forks: Array(N).fill(null), phils: Array.from({ length: N }, () => ({ state: "thinking", holds: [], meals: 0, timer: 0 })), deadlock: false, t: 0 });
const leftFork = (i) => i;
const rightFork = (i) => (i + 1) % N;

// Which fork philosopher i reaches for first and second under a strategy.
function order(i, strategy) {
  if (strategy === "ordered" && i === N - 1) return [rightFork(i), leftFork(i)]; // break the cycle
  return [leftFork(i), rightFork(i)];
}

function tick(prev, strategy, forceHungry = false) {
  const s = structuredClone(prev);
  s.t += 1;
  const who = forceHungry ? [0, 1, 2, 3, 4] : [Math.floor(Math.random() * N)];
  for (const i of who) {
    const p = s.phils[i];
    if (p.state === "thinking") {
      if (forceHungry || Math.random() < 0.6) p.state = "hungry";
    }
    if (p.state === "hungry") {
      const [first, second] = order(i, strategy);
      const want = p.holds.length === 0 ? first : second;
      if (s.forks[want] === null) {
        s.forks[want] = i;
        p.holds.push(want);
        if (p.holds.length === 2) {
          p.state = "eating";
          p.timer = 2;
        }
      }
    } else if (p.state === "eating") {
      p.timer -= 1;
      if (p.timer <= 0) {
        p.holds.forEach((f) => {
          s.forks[f] = null;
        });
        p.holds = [];
        p.meals += 1;
        p.state = "thinking";
      }
    }
  }
  // Deadlock: everyone hungry, each holding exactly one fork, every wanted fork taken.
  s.deadlock = s.phils.every((p, i) => p.state === "hungry" && p.holds.length === 1 && s.forks[order(i, strategy)[1]] !== null);
  return s;
}

const R = 92;
const C = 130;
const pos = (k, r = R) => {
  const a = (k / N) * Math.PI * 2 - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};

export default function DiningPhilosophersSim() {
  const [strategy, setStrategy] = useState("naive");
  const [s, setS] = useState(fresh);
  const [running, setRunning] = useState(false);

  const ref = useTicker(() => {
    if (s.deadlock) {
      setRunning(false);
      return;
    }
    setS(tick(s, strategy));
  }, 350, running);

  const worst = () => {
    let n = fresh();
    for (let k = 0; k < 2; k += 1) n = tick(n, strategy, true);
    setS(n);
    setRunning(false);
  };
  const choose = (v) => {
    setStrategy(v);
    setS(fresh());
    setRunning(false);
  };

  return (
    <div ref={ref}>
      <WidgetFrame
        title="Dining philosophers"
        tag="Simulation"
        hint="Each philosopher thinks, gets hungry, picks up one fork and then the other, eats, and puts both down. Run it, then force the worst timing: everyone grabs their first fork at once."
        actions={
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setRunning((r) => !r)} disabled={s.deadlock}>{running ? "Pause" : "Run"}</button>
            <button type="button" className="btn btn-sm" onClick={worst}>Everyone grabs at once</button>
            <button type="button" className="btn btn-text btn-sm" onClick={() => { setS(fresh()); setRunning(false); }}>Reset</button>
          </>
        }
      >
        <div className="net-toolbar">
          <Segmented
            label="Strategy"
            options={[
              { value: "naive", label: "Everyone: left fork, then right" },
              { value: "ordered", label: "Last philosopher: right fork first" },
            ]}
            value={strategy}
            onChange={choose}
          />
        </div>
        <div className="dp">
          <svg viewBox="0 0 260 260" className="dp-svg" role="img" aria-label={`Philosophers: ${s.phils.map((p, i) => `P${i} ${p.state}`).join(", ")}`}>
            <circle cx={C} cy={C} r="52" className="dp-table" />
            {s.forks.map((owner, f) => {
              const [x1, y1] = pos(f + 0.5, 40);
              const [x2, y2] = pos(f + 0.5, 64);
              let [hx1, hy1, hx2, hy2] = [x1, y1, x2, y2];
              if (owner !== null) {
                const [px, py] = pos(owner, 70);
                hx1 = (x1 + px) / 2;
                hy1 = (y1 + py) / 2;
                hx2 = (x2 + px) / 2;
                hy2 = (y2 + py) / 2;
              }
              return <line key={f} x1={hx1} y1={hy1} x2={hx2} y2={hy2} className={`dp-fork${owner !== null ? " is-held" : ""}`} />;
            })}
            {s.phils.map((p, i) => {
              const [x, y] = pos(i);
              return (
                <g key={i}>
                  <circle cx={x} cy={y} r="22" className={`dp-phil is-${p.state}${s.deadlock ? " is-stuck" : ""}`} />
                  <text x={x} y={y + 1} className="dp-label">P{i}</text>
                  <text x={x} y={y + 34} className="dp-meals">{p.meals} meals</text>
                </g>
              );
            })}
          </svg>
          <ul className="dp-legend">
            <li><i className="is-thinking" /> Thinking</li>
            <li><i className="is-hungry" /> Hungry (waiting for a fork)</li>
            <li><i className="is-eating" /> Eating</li>
          </ul>
        </div>
        <p className={`net-verdict${s.deadlock ? " is-no" : ""}`} role="status">
          {s.deadlock
            ? "Deadlock: every philosopher holds their left fork and waits forever for their right one. All four conditions hold: mutual exclusion, hold-and-wait, no preemption, and a circular wait."
            : strategy === "ordered"
              ? "The last philosopher reaches for the forks in the opposite order, so a circular wait can't form. Forcing the worst timing no longer deadlocks: this is lock ordering."
              : "Usually everyone gets to eat. But one unlucky timing makes each philosopher hold one fork and wait for the next."}
        </p>
      </WidgetFrame>
    </div>
  );
}
