import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

const LAYERS = ["Application", "Transport", "Network", "Link"];
const DEVICES = [
  { id: "laptop", label: "Laptop", layers: [0, 1, 2, 3] },
  { id: "router", label: "Router", layers: [2, 3] },
  { id: "server", label: "Server", layers: [0, 1, 2, 3] },
];

const DATA = { id: "data", label: "HTTP request", detail: "GET /index.html", bytes: 120, tone: "blue" };
const tcp = { id: "tcp", label: "TCP", detail: "51544 → 443 · seq 1001", bytes: 20, tone: "violet" };
const ip = (ttl) => ({ id: "ip", label: "IP", detail: `192.168.1.20 → 203.0.113.10 · TTL ${ttl}`, bytes: 20, tone: "green" });
const eth = (from, to) => ({ id: `eth-${from}`, label: "Ethernet", detail: `${from} → ${to}`, bytes: 14, tone: "amber" });
const fcs = (key) => ({ id: `fcs-${key}`, label: "FCS", detail: "checksum", bytes: 4, tone: "amber", trailer: true });

// Each stage: where the packet is, which layer is working, and the headers present (outermost first).
const STAGES = [
  { at: "laptop", layer: 0, parts: [DATA], text: "The browser writes an HTTP request into a socket. At this point it's just application bytes." },
  { at: "laptop", layer: 1, parts: [tcp, DATA], text: "Transport layer: TCP adds a 20-byte header with source and destination ports and a sequence number. Now it's a segment." },
  { at: "laptop", layer: 2, parts: [ip(64), tcp, DATA], text: "Network layer: IP adds a 20-byte header with source and destination addresses and a TTL. Now it's a packet." },
  { at: "laptop", layer: 3, parts: [eth("laptop MAC", "router MAC"), ip(64), tcp, DATA, fcs("a")], text: "Link layer: Ethernet wraps it in a frame addressed to the router's MAC address (the next hop, not the server), plus a checksum trailer." },
  { at: "router", layer: 3, parts: [ip(64), tcp, DATA], text: "The router checks and strips the Ethernet frame. Link-layer addresses only matter for one hop." },
  { at: "router", layer: 2, parts: [eth("router MAC", "next-hop MAC"), ip(63), tcp, DATA, fcs("b")], text: "It reads only the IP header: looks up the destination, decrements the TTL, and wraps the packet in a new frame for the next link. It never looks at TCP or HTTP." },
  { at: "server", layer: 3, parts: [ip(63), tcp, DATA], text: "At the server, the network card accepts a frame addressed to its MAC and strips the Ethernet header and trailer." },
  { at: "server", layer: 2, parts: [tcp, DATA], text: "The destination IP matches this host, so the kernel strips the IP header and hands the segment to TCP." },
  { at: "server", layer: 1, parts: [DATA], text: "TCP checks the sequence number, acknowledges it, and delivers the bytes to the process listening on port 443." },
  { at: "server", layer: 0, parts: [DATA], text: "The web server reads exactly what the browser wrote. Neither application ever saw a header from the layers below." },
];

export default function LayerEncapsulationSim() {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stage = STAGES[i];
  const total = stage.parts.reduce((n, p) => n + p.bytes, 0);
  const overhead = total - DATA.bytes;

  const ref = useTicker(() => {
    if (i >= STAGES.length - 1) setPlaying(false);
    else setI(i + 1);
  }, 2200, playing);

  return (
    <WidgetFrame
      title="Encapsulation, layer by layer"
      tag="Step through"
      hint="Follow one HTTP request down the laptop's stack, across a router and up the server's stack. Watch which headers are added, which are rewritten, and which layers each device actually uses."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>Back</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setI((v) => Math.min(STAGES.length - 1, v + 1))} disabled={i === STAGES.length - 1}>Next step</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { if (i === STAGES.length - 1) setI(0); setPlaying((p) => !p); }} aria-pressed={playing}>{playing ? "Pause" : "Play"}</button>
          <button type="button" className="btn btn-text btn-sm" onClick={() => { setI(0); setPlaying(false); }}>Restart</button>
          <span className="net-step-count">Step {i + 1} / {STAGES.length}</span>
        </>
      }
    >
      <div ref={ref} className="enc-devices">
        {DEVICES.map((d) => (
          <div key={d.id} className={`enc-device${stage.at === d.id ? " is-here" : ""}`}>
            <strong>{d.label}</strong>
            <ol>
              {LAYERS.map((name, li) => {
                const used = d.layers.includes(li);
                const active = stage.at === d.id && stage.layer === li;
                return (
                  <li key={name} className={`${used ? "" : "is-unused"}${active ? " is-active" : ""}`}>
                    <span>L{[7, 4, 3, 2][li]}</span> {name}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>

      <div className="enc-packet" aria-label="Current packet contents">
        <AnimatePresence initial={false} mode="popLayout">
          {stage.parts.map((p) => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.3 }}
              className={`enc-part tone-${p.tone}${p.id === "data" ? " is-data" : ""}`}
            >
              <span className="enc-part-label">{p.label} <em>{p.bytes} B</em></span>
              <span className="enc-part-detail">{p.detail}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="enc-foot">
        <p className="net-note" aria-live="polite">{stage.text}</p>
        <div className="enc-bytes">
          <span><b>{total}</b> bytes on this hop</span>
          <span><b>{overhead}</b> bytes of headers ({Math.round((overhead / total) * 100)}%)</span>
        </div>
      </div>
    </WidgetFrame>
  );
}
