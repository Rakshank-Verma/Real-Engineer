import { useState } from "react";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

// Each message: direction (c = client→server, s = server→client), label, optional lost flag,
// the TCP states after it, and an explanation.
const SCENARIOS = {
  open: {
    label: "Handshake + data",
    start: ["CLOSED", "LISTEN"],
    msgs: [
      { d: "c", label: "SYN  seq=1000", states: ["SYN_SENT", "LISTEN"], text: "The client picks a random initial sequence number (1000) and sends SYN, plus options: MSS 1460, window scaling, SACK permitted." },
      { d: "s", label: "SYN-ACK  seq=5000 ack=1001", states: ["SYN_SENT", "SYN_RCVD"], text: "The server picks its own ISN (5000) and acknowledges the client's: \"next I expect byte 1001\". The SYN itself counts as one sequence number." },
      { d: "c", label: "ACK  ack=5001", states: ["ESTABLISHED", "ESTABLISHED"], text: "The client acknowledges the server's ISN. One full round trip has passed and both sides are ESTABLISHED." },
      { d: "c", label: "GET /  seq=1001 len=100", states: ["ESTABLISHED", "ESTABLISHED"], text: "Now the request can go. (Real clients often send it together with the final ACK.) It carries bytes 1001–1100." },
      { d: "s", label: "ACK ack=1101 + 200 OK seq=5001 len=1460", states: ["ESTABLISHED", "ESTABLISHED"], text: "The server acknowledges everything up to 1100 and starts sending the response, piggy-backing the ACK on the data." },
      { d: "c", label: "ACK  ack=6461", states: ["ESTABLISHED", "ESTABLISHED"], text: "The client acknowledges the response bytes. The sender can now discard them from its retransmission buffer." },
    ],
  },
  loss: {
    label: "Packet loss",
    start: ["ESTABLISHED", "ESTABLISHED"],
    msgs: [
      { d: "s", label: "seq=1  len=1000", states: ["ESTABLISHED", "ESTABLISHED"], text: "The server sends a response in 1,000-byte segments. The first arrives fine." },
      { d: "c", label: "ACK 1001", states: ["ESTABLISHED", "ESTABLISHED"], text: "The client acknowledges: \"I have everything before 1001\"." },
      { d: "s", label: "seq=1001  len=1000", lost: true, states: ["ESTABLISHED", "ESTABLISHED"], text: "This segment is dropped by a congested router. Nobody is told; TCP has to notice." },
      { d: "s", label: "seq=2001  len=1000", states: ["ESTABLISHED", "ESTABLISHED"], text: "The next segment arrives, but there's a gap. The client buffers it (it can't deliver it to the app out of order)." },
      { d: "c", label: "ACK 1001  (dup 1)", dup: true, states: ["ESTABLISHED", "ESTABLISHED"], text: "Cumulative ACKs can only say \"still waiting for 1001\". This is a duplicate ACK." },
      { d: "s", label: "seq=3001  len=1000", states: ["ESTABLISHED", "ESTABLISHED"], text: "More data arrives and is buffered behind the hole: head-of-line blocking." },
      { d: "c", label: "ACK 1001  (dup 2)", dup: true, states: ["ESTABLISHED", "ESTABLISHED"], text: "A second duplicate ACK. (With SACK, it would also say \"but I have 2001–4000\".)" },
      { d: "s", label: "seq=4001  len=1000", states: ["ESTABLISHED", "ESTABLISHED"], text: "Another segment is buffered." },
      { d: "c", label: "ACK 1001  (dup 3)", dup: true, states: ["ESTABLISHED", "ESTABLISHED"], text: "Three duplicate ACKs: the sender concludes segment 1001 was lost (not just reordered)." },
      { d: "s", label: "RETRANSMIT seq=1001", retx: true, states: ["ESTABLISHED", "ESTABLISHED"], text: "Fast retransmit: resend 1001 immediately instead of waiting for the retransmission timer. The sender also halves its congestion window." },
      { d: "c", label: "ACK 5001", states: ["ESTABLISHED", "ESTABLISHED"], text: "The hole is filled, so the client delivers all four segments to the app at once and acknowledges everything up to 5000 in a single cumulative ACK." },
    ],
  },
  close: {
    label: "Closing",
    start: ["ESTABLISHED", "ESTABLISHED"],
    msgs: [
      { d: "c", label: "FIN  seq=7000", states: ["FIN_WAIT_1", "ESTABLISHED"], text: "The client is done sending and calls close(). It sends FIN; it can still receive data (half-close)." },
      { d: "s", label: "ACK  ack=7001", states: ["FIN_WAIT_2", "CLOSE_WAIT"], text: "The server's kernel acknowledges. The server is now in CLOSE_WAIT until its application calls close(). If the app never does, sockets pile up in CLOSE_WAIT: a leak." },
      { d: "s", label: "FIN  seq=9000", states: ["FIN_WAIT_2", "LAST_ACK"], text: "The server application finishes and closes, sending its own FIN." },
      { d: "c", label: "ACK  ack=9001", states: ["TIME_WAIT", "CLOSED"], text: "The client acknowledges and enters TIME_WAIT for 2 × MSL (60 s on Linux), so it can re-send this ACK if it's lost and so old packets die before the 5-tuple is reused." },
    ],
  },
};

const ROW = 34;
const TOP = 46;

export default function TcpHandshakeSim() {
  const [key, setKey] = useState("open");
  const [n, setN] = useState(0);
  const [playing, setPlaying] = useState(false);
  const sc = SCENARIOS[key];
  const shown = sc.msgs.slice(0, n);
  const states = n === 0 ? sc.start : sc.msgs[n - 1].states;
  const current = n === 0 ? null : sc.msgs[n - 1];
  const H = TOP + sc.msgs.length * ROW + 18;

  const ref = useTicker(() => {
    if (n >= sc.msgs.length) setPlaying(false);
    else setN(n + 1);
  }, 1500, playing);

  function choose(k) {
    setKey(k);
    setN(0);
    setPlaying(false);
  }

  return (
    <WidgetFrame
      title="Inside a TCP connection"
      tag="Step through"
      hint="Pick a scenario and step through the segments. Watch the sequence and acknowledgement numbers, and the connection state on each side."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setN((v) => Math.max(0, v - 1))} disabled={n === 0}>Back</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setN((v) => Math.min(sc.msgs.length, v + 1))} disabled={n === sc.msgs.length}>Next segment</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { if (n === sc.msgs.length) setN(0); setPlaying((p) => !p); }} aria-pressed={playing}>{playing ? "Pause" : "Play"}</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => { setN(0); setPlaying(false); }}>Reset</button>
        </>
      }
    >
      <div className="net-toolbar">
        <Segmented label="Scenario" value={key} onChange={choose} options={Object.entries(SCENARIOS).map(([value, s]) => ({ value, label: s.label }))} />
      </div>
      <div ref={ref} className="tcp-wrap">
        <div className="tcp-states">
          <span className="tcp-state">Client: <b>{states[0]}</b></span>
          <span className="tcp-state">Server: <b>{states[1]}</b></span>
        </div>
        <svg viewBox={`0 0 600 ${H}`} className="tcp-svg" role="img" aria-label="Sequence diagram of TCP segments">
          <text x="70" y="22" textAnchor="middle" className="tcp-host">Client</text>
          <text x="530" y="22" textAnchor="middle" className="tcp-host">Server</text>
          <line x1="70" x2="70" y1="32" y2={H - 6} className="tcp-life" />
          <line x1="530" x2="530" y1="32" y2={H - 6} className="tcp-life" />
          {shown.map((m, k) => {
            const y1 = TOP + k * ROW;
            const y2 = y1 + ROW - 10;
            const [xa, xb] = m.d === "c" ? [70, 530] : [530, 70];
            const xe = m.lost ? (xa + xb) / 2 : xb;
            const ye = m.lost ? (y1 + y2) / 2 : y2;
            const cls = `tcp-msg${m.d === "s" ? " is-server" : ""}${m.lost ? " is-lost" : ""}${m.dup ? " is-dup" : ""}${m.retx ? " is-retx" : ""}${k === n - 1 ? " is-current" : ""}`;
            const dir = xb > xa ? 1 : -1;
            return (
              <g key={k} className={cls}>
                <line x1={xa} y1={y1} x2={xe} y2={ye} />
                {m.lost ? (
                  <text x={xe} y={ye + 5} textAnchor="middle" className="tcp-x">✕</text>
                ) : (
                  <path d={`M${xe},${ye} l${-8 * dir},-5 l0,10 Z`} />
                )}
                <text x="300" y={(y1 + y2) / 2 - 5} textAnchor="middle" className="tcp-label">{m.label}</text>
              </g>
            );
          })}
          {key === "close" && n === sc.msgs.length && (
            <g className="tcp-wait">
              <rect x="40" y={TOP + n * ROW - 6} width="60" height="16" rx="5" />
              <text x="70" y={TOP + n * ROW + 6} textAnchor="middle">2×MSL</text>
            </g>
          )}
        </svg>
        <p className="net-note" aria-live="polite">{current ? current.text : "Press Next segment to start."}</p>
      </div>
    </WidgetFrame>
  );
}
