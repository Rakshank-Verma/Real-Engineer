import { useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

// Base-and-bounds and segmentation translation for a 16 KB address space in 64 KB of RAM.
const KB = 1024;
const AS = 16 * KB;
const PHYS = 64 * KB;
// Segmentation view: the segments sit between 26 and 37 KB, so show only 24–40 KB of physical memory.
const ZOOM_FROM = 24 * KB;
const ZOOM_SPAN = 16 * KB;

// Segment table in the style of a classic textbook example: code, heap, and a stack that grows down.
const SEGMENTS = [
  { id: 0, name: "Code", bits: "00", base: 32 * KB, size: 2 * KB, grows: 1, cls: "is-code" },
  { id: 1, name: "Heap", bits: "01", base: 34 * KB, size: 3 * KB, grows: 1, cls: "is-heap" },
  { id: 3, name: "Stack", bits: "11", base: 28 * KB, size: 2 * KB, grows: -1, cls: "is-stack" },
];
const SEG_PRESETS = [100, 4200, 7 * KB, 15 * KB, 9 * KB];
const BB_PRESETS = [0, 1000, 3 * KB, 5 * KB];

const kb = (b) => (b % KB === 0 ? `${b / KB} KB` : `${b.toLocaleString()}`);

function translateSeg(va) {
  const segBits = va >> 12;
  const offset = va & 0xfff;
  const seg = SEGMENTS.find((s) => s.id === segBits);
  if (!seg) return { segBits, offset, fault: "No segment uses these top bits." };
  if (seg.grows === 1) {
    if (offset >= seg.size) return { seg, segBits, offset, fault: `Offset ${offset} is past the ${seg.name.toLowerCase()} segment's size (${seg.size}).` };
    return { seg, segBits, offset, pa: seg.base + offset };
  }
  const neg = offset - 4 * KB; // a downward-growing segment uses a negative offset from its base
  if (-neg > seg.size) return { seg, segBits, offset, neg, fault: `Negative offset ${neg} reaches further than the stack's size (${seg.size}).` };
  return { seg, segBits, offset, neg, pa: seg.base + neg };
}

export default function AddressTranslationSim({ mode: initialMode = "bb" }) {
  const [mode, setMode] = useState(initialMode);
  const [base, setBase] = useState(32 * KB);
  const [bounds, setBounds] = useState(4 * KB);
  const [vaText, setVaText] = useState(initialMode === "seg" ? "4200" : "1000");
  const va = Number.parseInt(vaText, vaText.trim().toLowerCase().startsWith("0x") ? 16 : 10);
  const vaValid = Number.isInteger(va) && va >= 0 && va < AS;

  let result = null;
  if (vaValid && mode === "bb") result = va < bounds ? { pa: base + va } : { fault: `${va} is not below the bounds register (${bounds}).` };
  if (vaValid && mode === "seg") result = translateSeg(va);

  const choose = (m) => {
    setMode(m);
    setVaText(m === "bb" ? "1000" : "4200");
  };

  return (
    <WidgetFrame
      title="Address translation"
      tag="Try it"
      hint="A process sees a 16 KB address space starting at 0. The hardware adds a base (and checks a bound) on every memory access to find the real, physical address. Type a virtual address or pick one."
    >
      <div className="net-toolbar">
        <Segmented label="Mechanism" options={[{ value: "bb", label: "Base and bounds" }, { value: "seg", label: "Segmentation" }]} value={mode} onChange={choose} />
      </div>
      {mode === "bb" && (
        <div className="net-controls">
          <Slider label="Base register" min={0} max={PHYS - AS} step={KB} value={base} onChange={setBase} format={kb} />
          <Slider label="Bounds register (size)" min={KB} max={AS} step={KB} value={bounds} onChange={setBounds} format={kb} />
        </div>
      )}
      <div className="at-input">
        <label className="net-field">
          Virtual address (decimal or 0x…)
          <input value={vaText} onChange={(e) => setVaText(e.target.value)} aria-invalid={!vaValid} spellCheck="false" />
        </label>
        <div className="at-presets">
          {(mode === "bb" ? BB_PRESETS : SEG_PRESETS).map((p) => (
            <button key={p} type="button" className={`btn btn-sm${va === p ? " is-on" : ""}`} onClick={() => setVaText(String(p))}>{p.toLocaleString()}</button>
          ))}
        </div>
      </div>

      {mode === "seg" && vaValid && (
        <div className="at-bits" aria-label="Virtual address bits">
          {va.toString(2).padStart(14, "0").split("").map((b, i) => (
            <span key={i} className={i < 2 ? "is-seg" : "is-off"}>{b}</span>
          ))}
          <em>segment {(va >> 12).toString(2).padStart(2, "0")} · offset {va & 0xfff}</em>
        </div>
      )}

      <div className="at-maps">
        <div className="at-map">
          <span className="at-map-title">Virtual (what the process sees)</span>
          <div className="at-bar">
            {mode === "bb" ? (
              <span className="at-region is-code" style={{ top: 0, height: `${(bounds / AS) * 100}%` }}>valid: 0 – {bounds - 1}</span>
            ) : (
              SEGMENTS.map((s) => {
                const top = s.grows === 1 ? s.id * 4 * KB : (s.id + 1) * 4 * KB - s.size;
                return <span key={s.id} className={`at-region ${s.cls}`} style={{ top: `${(top / AS) * 100}%`, height: `${(s.size / AS) * 100}%` }}>{s.name}</span>;
              })
            )}
            {vaValid && <i className={`at-marker${result?.fault ? " is-fault" : ""}`} style={{ top: `${(va / AS) * 100}%` }} />}
          </div>
          <span className="at-scale"><span>0</span><span>16 KB</span></span>
        </div>
        <div className="at-arrow" aria-hidden="true">→</div>
        <div className="at-map">
          <span className="at-map-title">{mode === "bb" ? "Physical memory (64 KB)" : "Physical memory (24–40 KB shown)"}</span>
          <div className="at-bar">
            {mode === "bb" ? (
              <>
                <span className="at-region is-code" style={{ top: `${(base / PHYS) * 100}%`, height: `${(bounds / PHYS) * 100}%` }}>process</span>
                <span className="at-region is-os" style={{ top: 0, height: `${(16 * KB / PHYS) * 100}%` }}>OS</span>
              </>
            ) : (
              SEGMENTS.map((s) => {
                const top = s.grows === 1 ? s.base : s.base - s.size;
                return <span key={s.id} className={`at-region ${s.cls}`} style={{ top: `${((top - ZOOM_FROM) / ZOOM_SPAN) * 100}%`, height: `${(s.size / ZOOM_SPAN) * 100}%` }}>{s.name}</span>;
              })
            )}
            {result?.pa !== undefined && (
              <i className="at-marker" style={{ top: `${mode === "bb" ? (result.pa / PHYS) * 100 : ((result.pa - ZOOM_FROM) / ZOOM_SPAN) * 100}%` }} />
            )}
          </div>
          <span className="at-scale">{mode === "bb" ? <><span>0</span><span>64 KB</span></> : <><span>24 KB</span><span>40 KB</span></>}</span>
        </div>
      </div>

      <p className={`net-verdict${!vaValid ? "" : result?.fault ? " is-no" : " is-yes"}`} role="status">
        {!vaValid
          ? "Enter an address between 0 and 16,383."
          : result.fault
            ? `Segmentation fault: ${result.fault} The hardware raises an exception and the OS usually kills the process.`
            : mode === "bb"
              ? `Physical address = base + virtual = ${base.toLocaleString()} + ${va.toLocaleString()} = ${result.pa.toLocaleString()}.`
              : result.neg !== undefined
                ? `Stack grows down: offset ${result.offset} becomes ${result.neg}. Physical = ${result.seg.base.toLocaleString()} + (${result.neg}) = ${result.pa.toLocaleString()}.`
                : `${result.seg.name} segment: physical = base + offset = ${result.seg.base.toLocaleString()} + ${result.offset} = ${result.pa.toLocaleString()}.`}
      </p>

      {mode === "seg" && (
        <div className="table-wrap">
          <table className="data-table os-table">
            <thead><tr><th>Segment</th><th>Top bits</th><th>Base</th><th>Size</th><th>Grows</th></tr></thead>
            <tbody>
              {SEGMENTS.map((s) => (
                <tr key={s.id}><th>{s.name}</th><td><code>{s.bits}</code></td><td>{kb(s.base)}</td><td>{kb(s.size)}</td><td>{s.grows === 1 ? "up" : "down"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </WidgetFrame>
  );
}
