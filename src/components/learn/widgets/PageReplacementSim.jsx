import { useMemo, useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

// Page replacement policies on a reference string: which page to evict when memory is full.
const POLICIES = [
  { value: "opt", label: "Optimal" },
  { value: "fifo", label: "FIFO" },
  { value: "lru", label: "LRU" },
  { value: "clock", label: "Clock" },
  { value: "random", label: "Random" },
];
const PRESETS = [
  { label: "Textbook string", refs: "0 1 2 0 1 3 0 3 1 2 1", frames: 3 },
  { label: "Looping (LRU's worst case)", refs: "0 1 2 3 4 0 1 2 3 4 0 1 2 3 4", frames: 4 },
  { label: "Belady's anomaly", refs: "1 2 3 4 1 2 5 1 2 3 4 5", frames: 3 },
  { label: "Hot and cold pages", refs: "0 1 0 2 0 1 3 0 1 4 0 1 5 0 1 2", frames: 3 },
];

// Deterministic pseudo-random choice so "Random" gives the same answer on every render.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

export function simulate(refs, frames, policy) {
  const mem = [];
  const lastUse = {};
  const loadedAt = {};
  const refBit = {};
  let hand = 0;
  const rand = seeded(7);
  const steps = refs.map((page, t) => {
    let hit = mem.includes(page);
    let evicted = null;
    if (hit) {
      refBit[page] = 1;
    } else {
      if (mem.length < frames) {
        mem.push(page);
      } else {
        let slot;
        if (policy === "fifo") slot = mem.indexOf(mem.reduce((a, b) => (loadedAt[b] < loadedAt[a] ? b : a)));
        else if (policy === "lru") slot = mem.indexOf(mem.reduce((a, b) => (lastUse[b] < lastUse[a] ? b : a)));
        else if (policy === "random") slot = Math.floor(rand() * frames);
        else if (policy === "opt") {
          const nextUse = (p) => {
            const k = refs.indexOf(p, t + 1);
            return k === -1 ? Infinity : k;
          };
          slot = mem.indexOf(mem.reduce((a, b) => (nextUse(b) > nextUse(a) ? b : a)));
        } else {
          // Clock: sweep, clearing use bits, until a page with use bit 0 is found.
          while (refBit[mem[hand]]) {
            refBit[mem[hand]] = 0;
            hand = (hand + 1) % frames;
          }
          slot = hand;
          hand = (hand + 1) % frames;
        }
        evicted = mem[slot];
        mem[slot] = page;
      }
      loadedAt[page] = t;
      refBit[page] = 1;
    }
    lastUse[page] = t;
    return { page, hit, evicted, mem: [...mem] };
  });
  const hits = steps.filter((s) => s.hit).length;
  return { steps, hits, misses: steps.length - hits };
}

const parse = (text) => text.trim().split(/[\s,]+/).filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 100).slice(0, 30);

export default function PageReplacementSim() {
  const [text, setText] = useState(PRESETS[0].refs);
  const [frames, setFrames] = useState(3);
  const [policy, setPolicy] = useState("fifo");
  const refs = parse(text);
  const result = useMemo(() => simulate(refs, frames, policy), [text, frames, policy]); // eslint-disable-line react-hooks/exhaustive-deps
  const compare = useMemo(() => POLICIES.map((p) => ({ ...p, ...simulate(refs, frames, p.value) })), [text, frames]); // eslint-disable-line react-hooks/exhaustive-deps
  const belady = useMemo(() => {
    const a = simulate(refs, frames, "fifo").misses;
    const b = simulate(refs, frames + 1, "fifo").misses;
    return b > a ? { a, b } : null;
  }, [text, frames]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <WidgetFrame
      title="Page replacement policies"
      tag="Try it"
      hint="Memory holds only a few pages. When a new page is needed and memory is full, the policy picks a victim to evict. Each column is one memory reference; green is a hit, rose is a miss."
    >
      <div className="net-toolbar">
        {PRESETS.map((p) => (
          <button key={p.label} type="button" className={`btn btn-sm${text === p.refs ? " is-on" : ""}`} onClick={() => { setText(p.refs); setFrames(p.frames); }}>{p.label}</button>
        ))}
      </div>
      <div className="pr-inputs">
        <label className="net-field">
          Reference string (page numbers)
          <input value={text} onChange={(e) => setText(e.target.value)} spellCheck="false" />
        </label>
        <Slider label="Physical frames" min={1} max={6} value={frames} onChange={setFrames} />
      </div>
      <div className="net-toolbar">
        <Segmented label="Policy" options={POLICIES} value={policy} onChange={setPolicy} />
      </div>

      <div className="pr-grid-wrap">
        <table className="pr-grid">
          <thead>
            <tr>
              <th scope="row">Access</th>
              {result.steps.map((s, i) => <th key={i} className={s.hit ? "is-hit" : "is-miss"}>{s.page}</th>)}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: frames }, (_, f) => (
              <tr key={f}>
                <th scope="row">Frame {f}</th>
                {result.steps.map((s, i) => (
                  <td key={i} className={s.mem[f] === s.page ? (s.hit ? "is-hit" : "is-miss") : undefined}>{s.mem[f] ?? ""}</td>
                ))}
              </tr>
            ))}
            <tr className="pr-evict">
              <th scope="row">Evicted</th>
              {result.steps.map((s, i) => <td key={i}>{s.evicted ?? ""}</td>)}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="table-wrap">
        <table className="data-table os-table">
          <thead><tr><th>Policy</th><th>Hits</th><th>Misses</th><th>Hit rate</th></tr></thead>
          <tbody>
            {compare.map((p) => (
              <tr key={p.value} className={p.value === policy ? "is-current" : undefined}>
                <th>{p.label}</th><td>{p.hits}</td><td>{p.misses}</td><td>{refs.length ? `${Math.round((p.hits / refs.length) * 100)}%` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="net-note">
        {belady
          ? `Belady's anomaly: with FIFO, adding a frame (${frames} → ${frames + 1}) raises misses from ${belady.a} to ${belady.b}. LRU and Optimal never do this.`
          : "Optimal evicts the page used furthest in the future. It's impossible to implement (it needs the future) but it's the yardstick: every real policy is measured against it. Cold-start misses happen under every policy."}
      </p>
    </WidgetFrame>
  );
}
