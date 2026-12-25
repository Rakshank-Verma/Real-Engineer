import { useMemo, useState } from "react";
import WidgetFrame from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

const RESOURCES = 8;
const PACKETS = 3;
const ONE_WAY = 3; // ticks for a packet or request to cross the network
const RTT = ONE_WAY * 2;
const LINK = 3; // packets the link can send per tick
const LOST_SEND_INDEX = 4; // the fifth packet put on the wire is dropped

const PROTOCOLS = [
  { id: "h1", title: "HTTP/1.1", sub: "6 TCP connections, one request at a time each" },
  { id: "h2", title: "HTTP/2", sub: "1 TCP connection, all streams multiplexed" },
  { id: "h3", title: "HTTP/3", sub: "1 QUIC connection, independent streams" },
];

// A tiny discrete-time model: the link sends LINK packets per tick, packets arrive ONE_WAY ticks later,
// and a lost packet is resent one RTT after it was sent. Delivery to the app respects each
// protocol's ordering rule.
function simulate(proto, lossy) {
  const conns = proto === "h1" ? 6 : 1;
  // Which connection serves which resources, in order.
  const owner = Array.from({ length: RESOURCES }, (_, r) => r % conns);
  const queues = Array.from({ length: conns }, () => []); // packets ready to send per connection
  const nextReq = Array.from({ length: conns }, (_, c) => owner.findIndex((o) => o === c));
  const arrive = {}; // `${r}:${p}` -> tick it arrived
  const deliver = {}; // `${r}:${p}` -> tick it was delivered to the app
  const lostAt = {};
  const seqs = Array.from({ length: conns }, () => []);
  let sendIndex = 0;
  let retx = null; // { key, conn, due }
  let rr = 0;
  const pendingReady = []; // { conn, r, at }

  const enqueue = (conn, r, at) => pendingReady.push({ conn, r, at });

  if (proto === "h1") {
    for (let c = 0; c < conns; c += 1) if (nextReq[c] !== -1) enqueue(c, nextReq[c], ONE_WAY);
  } else {
    // All requests go out at once; the server sends the responses back to back.
    for (let r = 0; r < RESOURCES; r += 1) for (let p = 0; p < PACKETS; p += 1) queues[0].push({ r, p, at: ONE_WAY });
  }

  const complete = {};
  const delivered = new Set();

  function tryDeliver(t) {
    // Ordering units: h1/h2 = per connection byte stream; h3 = per stream.
    let progress = true;
    while (progress) {
      progress = false;
      for (const key of Object.keys(arrive)) {
        if (delivered.has(key) || arrive[key] > t) continue;
        const [r, p] = key.split(":").map(Number);
        let prev = null;
        if (proto === "h3") prev = p > 0 ? `${r}:${p - 1}` : null;
        else {
          const seq = seqs[owner[r]];
          const idx = seq.indexOf(key);
          prev = idx > 0 ? seq[idx - 1] : null;
        }
        if (prev === null || delivered.has(prev)) {
          delivered.add(key);
          deliver[key] = t;
          progress = true;
          if ([...Array(PACKETS).keys()].every((q) => delivered.has(`${r}:${q}`))) {
            complete[r] = t;
            if (proto === "h1") {
              const c = owner[r];
              const next = owner.findIndex((o, idx) => o === c && idx > r);
              if (next !== -1) enqueue(c, next, t + ONE_WAY + ONE_WAY); // request travels, response starts
            }
          }
        }
      }
    }
  }

  for (let t = 0; t < 200 && Object.keys(complete).length < RESOURCES; t += 1) {
    tryDeliver(t);
    for (let k = pendingReady.length - 1; k >= 0; k -= 1) {
      const pr = pendingReady[k];
      if (pr.at <= t) {
        for (let p = 0; p < PACKETS; p += 1) queues[pr.conn].push({ r: pr.r, p, at: pr.at });
        pendingReady.splice(k, 1);
      }
    }
    // Send up to LINK packets this tick, retransmissions first.
    for (let slot = 0; slot < LINK; slot += 1) {
      let pkt = null;
      if (retx && retx.due <= t) {
        pkt = { ...retx.pkt, retx: true };
        retx = null;
      } else {
        for (let k = 0; k < conns && !pkt; k += 1) {
          const c = (rr + k) % conns;
          if (queues[c].length && queues[c][0].at <= t) {
            pkt = queues[c].shift();
            rr = c + 1;
          }
        }
      }
      if (!pkt) break;
      const key = `${pkt.r}:${pkt.p}`;
      if (!pkt.retx) {
        seqs[owner[pkt.r]].push(key);
        if (lossy && sendIndex === LOST_SEND_INDEX) {
          lostAt[key] = t;
          retx = { pkt, due: t + RTT };
          sendIndex += 1;
          continue;
        }
        sendIndex += 1;
      }
      arrive[key] = t + ONE_WAY;
    }
  }
  const end = Math.max(...Object.values(complete));
  return { arrive, deliver, lostAt, complete, end };
}

function cellState(sim, key, t) {
  if (sim.deliver[key] !== undefined && sim.deliver[key] <= t) return "done";
  if (sim.arrive[key] !== undefined && sim.arrive[key] <= t) return "blocked";
  if (sim.lostAt[key] !== undefined && sim.lostAt[key] + 1 <= t) return "lost";
  return "pending";
}

export default function HolBlockingSim() {
  const [lossy, setLossy] = useState(true);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const sims = useMemo(() => Object.fromEntries(PROTOCOLS.map((p) => [p.id, simulate(p.id, lossy)])), [lossy]);
  const end = Math.max(...Object.values(sims).map((s) => s.end));

  const ref = useTicker(() => {
    if (t >= end + 3) setT(0);
    else setT(t + 1);
  }, 380, playing);

  return (
    <WidgetFrame
      title="Head-of-line blocking: HTTP/1.1 vs 2 vs 3"
      tag="Simulation"
      hint="Eight resources of three packets each load over the same link. One packet gets lost and is resent a round trip later. Amber cells arrived but are stuck behind the hole; green cells have reached the browser."
      actions={
        <>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>{playing ? "Pause" : "Play"}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setT(0)}>Restart</button>
          <label className="net-check">
            <input type="checkbox" checked={lossy} onChange={(e) => { setLossy(e.target.checked); setT(0); }} /> Drop the 5th packet sent
          </label>
          <span className="net-step-count">tick {Math.min(t, end)} · RTT = {RTT} ticks</span>
        </>
      }
    >
      <div ref={ref} className="hol-grid">
        {PROTOCOLS.map((p) => {
          const sim = sims[p.id];
          const doneCount = Object.values(sim.complete).filter((c) => c <= t).length;
          return (
            <div key={p.id} className="hol-panel">
              <div className="hol-head">
                <strong>{p.title}</strong>
                <span>{p.sub}</span>
              </div>
              <div className="hol-rows">
                {Array.from({ length: RESOURCES }, (_, r) => (
                  <div key={r} className={`hol-row${sim.complete[r] <= t ? " is-complete" : ""}`}>
                    <span className="hol-name">res {r + 1}</span>
                    {Array.from({ length: PACKETS }, (_, q) => {
                      const st = cellState(sim, `${r}:${q}`, t);
                      return <span key={q} className={`hol-cell is-${st}`} aria-hidden="true">{st === "lost" ? "✕" : ""}</span>;
                    })}
                  </div>
                ))}
              </div>
              <div className="hol-foot">
                <span>{doneCount}/{RESOURCES} loaded</span>
                <b>{t >= sim.end ? `page done at tick ${sim.end}` : "loading…"}</b>
              </div>
            </div>
          );
        })}
      </div>
      <p className="net-note">
        {lossy
          ? "HTTP/2 loses its multiplexing advantage the moment a packet drops: TCP won't hand over anything after the hole, so every stream waits for the retransmission. HTTP/3 only stalls the one stream that lost data. HTTP/1.1 also isolates the loss to one connection, but pays a full round trip before each connection's next request."
          : "Without loss, HTTP/2 and HTTP/3 behave the same: every request goes out at once. HTTP/1.1 is slower because each connection must wait for a whole response before it can send its next request."}
      </p>
    </WidgetFrame>
  );
}
