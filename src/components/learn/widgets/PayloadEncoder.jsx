import { useState } from "react";
import WidgetFrame from "./WidgetFrame.jsx";

const enc = new TextEncoder();

function varint(value) {
  let v = BigInt(value);
  const out = [];
  do {
    let byte = Number(v & 0x7fn);
    v >>= 7n;
    if (v > 0n) byte |= 0x80;
    out.push(byte);
  } while (v > 0n);
  return out;
}

// Encode { int64 id = 1; string name = 2; bool active = 3; repeated string tags = 4; } as protobuf.
function protobuf(msg) {
  const parts = [];
  const tag = (field, wire) => varint((field << 3) | wire);
  if (msg.id !== 0) parts.push({ field: "id", tone: "blue", bytes: [...tag(1, 0), ...varint(msg.id)] });
  if (msg.name) {
    const b = [...enc.encode(msg.name)];
    parts.push({ field: "name", tone: "green", bytes: [...tag(2, 2), ...varint(b.length), ...b] });
  }
  if (msg.active) parts.push({ field: "active", tone: "amber", bytes: [...tag(3, 0), 1] });
  msg.tags.forEach((t, k) => {
    const b = [...enc.encode(t)];
    parts.push({ field: `tags[${k}]`, tone: "violet", bytes: [...tag(4, 2), ...varint(b.length), ...b] });
  });
  return parts;
}

const hex = (b) => b.toString(16).padStart(2, "0");

export default function PayloadEncoder() {
  const [id, setId] = useState(1842);
  const [name, setName] = useState("Ada Lovelace");
  const [active, setActive] = useState(true);
  const [tags, setTags] = useState("admin, beta");
  const [count, setCount] = useState(1);

  const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
  const safeId = Number.isFinite(id) && id >= 0 ? Math.floor(id) : 0;
  const msg = { id: safeId, name, active, tags: tagList };
  const json = JSON.stringify(msg);
  const jsonBytes = enc.encode(json).length;
  const parts = protobuf(msg);
  const pbBytes = parts.reduce((n, p) => n + p.bytes.length, 0);
  const ratio = pbBytes ? jsonBytes / pbBytes : 0;
  const scale = (n) => {
    const total = n * count;
    return total >= 1e9 ? `${(total / 1e9).toFixed(1)} GB` : total >= 1e6 ? `${(total / 1e6).toFixed(1)} MB` : total >= 1e3 ? `${(total / 1e3).toFixed(1)} KB` : `${total} B`;
  };

  return (
    <WidgetFrame
      title="JSON vs Protocol Buffers on the wire"
      tag="Try it"
      hint="Edit the record and compare the bytes each format sends. JSON repeats every field name as text; protobuf sends a one-byte field number and wire type, then compact values."
    >
      <div className="pe-form">
        <label className="net-field"><span>id (int64)</span><input type="number" min="0" value={id} onChange={(e) => setId(Number(e.target.value))} /></label>
        <label className="net-field"><span>name (string)</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="net-field"><span>tags (comma-separated)</span><input value={tags} onChange={(e) => setTags(e.target.value)} /></label>
        <label className="net-check pe-check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> active (bool)</label>
      </div>

      <div className="pe-grid">
        <div className="pe-box">
          <div className="pe-box-head"><strong>JSON</strong><b>{jsonBytes} bytes</b></div>
          <code className="pe-json">{json}</code>
        </div>
        <div className="pe-box">
          <div className="pe-box-head"><strong>Protocol Buffers</strong><b>{pbBytes} bytes</b></div>
          <div className="pe-hex" aria-label="Protobuf bytes in hex">
            {parts.length === 0 && <span className="dns-empty">All fields are default values, so nothing is sent at all.</span>}
            {parts.map((p) => (
              <span key={p.field} className={`pe-field tone-${p.tone}`} title={p.field}>
                {p.bytes.map((b, k) => <span key={k} className={k === 0 ? "is-tag" : undefined}>{hex(b)}</span>)}
              </span>
            ))}
          </div>
          <div className="pe-legend">
            {parts.map((p) => <span key={p.field} className={`tone-${p.tone}`}><i /> {p.field}: {p.bytes.length} B</span>)}
          </div>
        </div>
      </div>

      <div className="pe-scale">
        <label className="net-field">
          <span>Messages</span>
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            <option value={1}>1</option>
            <option value={1e6}>1 million</option>
            <option value={1e9}>1 billion</option>
          </select>
        </label>
        <p className="net-note">
          JSON: <b>{scale(jsonBytes)}</b> · protobuf: <b>{scale(pbBytes)}</b>
          {ratio > 0 && <> · protobuf is <b>{ratio.toFixed(1)}×</b> smaller here.</>}
          {" "}The first byte of each coloured group is the tag: (field number &lt;&lt; 3) | wire type. Numbers use varints, so small values take one byte. Defaults (0, empty, false) aren't sent at all.
        </p>
      </div>
    </WidgetFrame>
  );
}
