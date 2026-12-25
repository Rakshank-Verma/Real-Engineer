import { useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

// Round trips before the response's first byte arrives, broken into labelled segments.
const SETUPS = [
  { id: "http", label: "HTTP over TCP (no TLS)", note: "Insecure baseline", segs: [["TCP", "tcp"], ["Request", "req"]] },
  { id: "tls12", label: "TCP + TLS 1.2", note: "Two TLS round trips", segs: [["TCP", "tcp"], ["TLS", "tls"], ["TLS", "tls"], ["Request", "req"]] },
  { id: "tls13", label: "TCP + TLS 1.3", note: "Key share in the first message", segs: [["TCP", "tcp"], ["TLS", "tls"], ["Request", "req"]] },
  { id: "tls13r", label: "TCP + TLS 1.3, 0-RTT resume", note: "Request rides with the ClientHello", segs: [["TCP", "tcp"], ["TLS + request", "req"]] },
  { id: "quic", label: "QUIC (HTTP/3)", note: "Transport and TLS combined", segs: [["QUIC + TLS", "tls"], ["Request", "req"]] },
  { id: "quic0", label: "QUIC, 0-RTT resume", note: "Request in the very first packet", segs: [["Request", "req"]] },
];

export default function HandshakeRttSim() {
  const [rtt, setRtt] = useState(100);
  const [dns, setDns] = useState(false);
  const [server, setServer] = useState(50);
  const dnsMs = dns ? 30 : 0;
  const maxMs = dnsMs + 4 * rtt + server;

  return (
    <WidgetFrame
      title="What a connection costs before the first byte"
      tag="Try it"
      hint="Drag the round-trip time to match a user's distance from the server. Each block is one round trip; the total is the time until the first byte of the response arrives."
      actions={
        <label className="net-check">
          <input type="checkbox" checked={dns} onChange={(e) => setDns(e.target.checked)} /> Include an uncached DNS lookup (≈ 30 ms)
        </label>
      }
    >
      <div className="net-controls">
        <Slider label="Round-trip time to the server" min={10} max={300} step={5} value={rtt} onChange={setRtt} format={(v) => `${v} ms`} />
        <Slider label="Server processing time" min={0} max={300} step={10} value={server} onChange={setServer} format={(v) => `${v} ms`} />
      </div>
      <div className="rtt-rows">
        {SETUPS.map((s) => {
          const total = dnsMs + s.segs.length * rtt + server;
          return (
            <div key={s.id} className="rtt-row">
              <div className="rtt-label">
                <strong>{s.label}</strong>
                <span>{s.note}</span>
              </div>
              <div className="rtt-track">
                {dns && <motion.span layout className="rtt-seg is-dns" style={{ width: `${(dnsMs / maxMs) * 100}%` }} title="DNS">DNS</motion.span>}
                {s.segs.map(([label, kind], k) => (
                  <motion.span layout key={k} className={`rtt-seg is-${kind}`} style={{ width: `${(rtt / maxMs) * 100}%` }} title={`${label}: ${rtt} ms`}>{label}</motion.span>
                ))}
                {server > 0 && <motion.span layout className="rtt-seg is-server" style={{ width: `${(server / maxMs) * 100}%` }} title={`Server: ${server} ms`}>srv</motion.span>}
              </div>
              <b className="rtt-total">{total} ms</b>
            </div>
          );
        })}
      </div>
      <p className="net-note">
        At {rtt} ms RTT, moving from TLS 1.2 to TLS 1.3 saves {rtt} ms on every new connection, and HTTP/3 saves another {rtt} ms. A CDN edge cuts the RTT itself, which shrinks every block at once.
      </p>
    </WidgetFrame>
  );
}
