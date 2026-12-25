import { useState } from "react";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";

function parse(ip) {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const v = Number(part);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

const fmt = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");
const maskOf = (len) => (len === 0 ? 0 : (2 ** 32 - 2 ** (32 - len)));
// Bitwise AND on unsigned 32-bit values without sign trouble.
const and = (a, b) => (((a & b) >>> 0));

function kind(n) {
  const inRange = (net, len) => and(n, maskOf(len)) === and(parse(net), maskOf(len));
  if (inRange("10.0.0.0", 8) || inRange("172.16.0.0", 12) || inRange("192.168.0.0", 16)) return { label: "Private (RFC 1918)", tone: "green" };
  if (inRange("127.0.0.0", 8)) return { label: "Loopback", tone: "violet" };
  if (inRange("169.254.0.0", 16)) return { label: "Link-local", tone: "amber" };
  if (inRange("100.64.0.0", 10)) return { label: "Carrier-grade NAT", tone: "amber" };
  if (inRange("224.0.0.0", 4)) return { label: "Multicast", tone: "rose" };
  return { label: "Public", tone: "blue" };
}

const PRESETS = [
  { ip: "192.168.1.130", len: 24 },
  { ip: "10.0.37.9", len: 20 },
  { ip: "172.31.200.17", len: 28 },
  { ip: "10.0.0.0", len: 16 },
];

export default function SubnetCalculator() {
  const [text, setText] = useState("192.168.1.130");
  const [len, setLen] = useState(24);
  const [test, setTest] = useState("192.168.2.10");
  const ip = parse(text);
  const testIp = parse(test);

  let info = null;
  if (ip !== null) {
    const mask = maskOf(len);
    const network = and(ip, mask);
    const size = 2 ** (32 - len);
    const broadcast = network + size - 1;
    const usable = len === 32 ? 1 : len === 31 ? 2 : size - 2;
    const first = len >= 31 ? network : network + 1;
    const last = len >= 31 ? broadcast : broadcast - 1;
    info = { mask, network, size, broadcast, usable, first, last, kind: kind(ip) };
  }

  const inside = info && testIp !== null ? and(testIp, info.mask) === info.network : null;
  const bits = ip === null ? [] : ip.toString(2).padStart(32, "0").split("");

  return (
    <WidgetFrame
      title="CIDR subnet calculator"
      tag="Try it"
      hint="Type an address and drag the prefix length. Network bits are highlighted; everything after them is the host part. Then test whether a second address is in the same subnet."
      actions={PRESETS.map((p) => (
        <button key={`${p.ip}/${p.len}`} type="button" className="btn btn-ghost btn-sm" onClick={() => { setText(p.ip); setLen(p.len); }}>
          {p.ip}/{p.len}
        </button>
      ))}
    >
      <div className="subnet-inputs">
        <label className="net-field">
          <span>IPv4 address</span>
          <input value={text} onChange={(e) => setText(e.target.value)} spellCheck="false" aria-invalid={ip === null} />
        </label>
        <Slider label="Prefix length" min={8} max={32} value={len} onChange={setLen} format={(v) => `/${v}`} />
      </div>

      {info ? (
        <>
          <div className="subnet-bits" aria-label="Address in binary">
            {bits.map((b, k) => (
              <span key={k} className={`${k < len ? "is-net" : "is-host"}${k % 8 === 7 && k < 31 ? " is-gap" : ""}`}>{b}</span>
            ))}
          </div>
          <div className="subnet-legend">
            <span><i className="is-net" /> {len} network bits</span>
            <span><i className="is-host" /> {32 - len} host bits</span>
            <span className={`net-pill tone-${info.kind.tone}`}>{info.kind.label}</span>
          </div>
          <dl className="net-kv">
            <div><dt>Network</dt><dd>{fmt(info.network)}/{len}</dd></div>
            <div><dt>Subnet mask</dt><dd>{fmt(info.mask)}</dd></div>
            <div><dt>Broadcast</dt><dd>{len >= 31 ? "none" : fmt(info.broadcast)}</dd></div>
            <div><dt>Usable range</dt><dd>{fmt(info.first)} – {fmt(info.last)}</dd></div>
            <div><dt>Addresses</dt><dd>{info.size.toLocaleString()}</dd></div>
            <div><dt>Usable hosts</dt><dd>{info.usable.toLocaleString()}</dd></div>
          </dl>
          <div className="subnet-test">
            <label className="net-field">
              <span>Is this address in the subnet?</span>
              <input value={test} onChange={(e) => setTest(e.target.value)} spellCheck="false" aria-invalid={testIp === null} />
            </label>
            <p className={`net-verdict${inside === null ? "" : inside ? " is-yes" : " is-no"}`} aria-live="polite">
              {inside === null
                ? "Enter a valid IPv4 address."
                : inside
                  ? `Yes: ${test.trim()} AND ${fmt(info.mask)} = ${fmt(info.network)}, the same network. Hosts talk directly (via ARP).`
                  : `No: ${test.trim()} AND ${fmt(info.mask)} = ${fmt(and(testIp, info.mask))}. Traffic must go through the default gateway.`}
            </p>
          </div>
        </>
      ) : (
        <p className="net-verdict is-no">That isn't a valid IPv4 address. Use four numbers from 0 to 255, like 10.0.1.25.</p>
      )}
    </WidgetFrame>
  );
}
