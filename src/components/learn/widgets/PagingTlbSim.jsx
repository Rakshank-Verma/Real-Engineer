import { useMemo, useState } from "react";
import WidgetFrame, { Slider } from "./WidgetFrame.jsx";
import useTicker from "../../../hooks/useTicker.js";

// Walk an array of 4-byte ints through a tiny 8-bit address space and watch the
// TLB turn spatial (and, on a second pass, temporal) locality into hits.
const ELEM = 4;
const START = 100;
const TLB_SIZE = 4;
const VA_BITS = 8;

function trace(pageSize, length, passes) {
  const tlb = []; // most recently used last
  const out = [];
  for (let p = 0; p < passes; p += 1) {
    for (let i = 0; i < length; i += 1) {
      const va = START + i * ELEM;
      const vpn = Math.floor(va / pageSize);
      const hit = tlb.includes(vpn);
      if (hit) tlb.splice(tlb.indexOf(vpn), 1);
      else if (tlb.length === TLB_SIZE) tlb.shift(); // evict least recently used
      tlb.push(vpn);
      out.push({ i, va, vpn, offset: va % pageSize, hit, pass: p, tlb: [...tlb] });
    }
  }
  return out;
}

export default function PagingTlbSim() {
  const [pageSize, setPageSize] = useState(16);
  const [length, setLength] = useState(10);
  const [passes, setPasses] = useState(1);
  const [pos, setPos] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const accesses = useMemo(() => trace(pageSize, length, passes), [pageSize, length, passes]);
  const offsetBits = Math.log2(pageSize);
  const shown = pos < 0 ? accesses : accesses.slice(0, pos + 1);
  const hits = shown.filter((a) => a.hit).length;
  const cur = pos >= 0 ? accesses[pos] : null;
  const lastPage = Math.floor((START + length * ELEM - 1) / pageSize);
  const firstPage = Math.floor(START / pageSize);

  const ref = useTicker(() => {
    if (pos + 1 >= accesses.length) setPlaying(false);
    else setPos(pos + 1);
  }, 450, playing);

  const change = (fn) => (v) => {
    fn(v);
    setPos(-1);
    setPlaying(false);
  };

  return (
    <div ref={ref}>
      <WidgetFrame
        title="Paging with a TLB"
        tag="Simulation"
        hint="A loop sums an array of 4-byte ints that starts at virtual address 100. Each access splits its address into a virtual page number (VPN) and an offset. The 4-entry TLB caches recent VPN translations."
        actions={
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { if (pos + 1 >= accesses.length) setPos(-1); setPlaying((p) => !p); }}>{playing ? "Pause" : pos >= 0 && pos + 1 < accesses.length ? "Resume" : "Play the loop"}</button>
            <button type="button" className="btn btn-sm" onClick={() => { setPlaying(false); setPos((p) => Math.min(accesses.length - 1, p + 1)); }}>Step</button>
            <button type="button" className="btn btn-text btn-sm" onClick={() => { setPlaying(false); setPos(-1); }}>Show all</button>
          </>
        }
      >
        <div className="net-controls">
          <Slider label="Page size" min={4} max={7} value={offsetBits} onChange={change((v) => setPageSize(2 ** v))} format={(v) => `${2 ** v} bytes`} />
          <Slider label="Array length" min={4} max={32} value={length} onChange={change(setLength)} format={(v) => `${v} ints`} />
          <Slider label="Passes over the array" min={1} max={2} value={passes} onChange={change(setPasses)} format={(v) => (v === 1 ? "once" : "twice")} />
        </div>

        <div className="tlb-addr" aria-label="Virtual address split">
          <span className="tlb-addr-label">{cur ? `a[${cur.i}] at VA ${cur.va}` : `${VA_BITS}-bit virtual address`}</span>
          <span className="tlb-bits">
            {(cur ? cur.va : 0).toString(2).padStart(VA_BITS, "0").split("").map((b, k) => (
              <span key={k} className={k < VA_BITS - offsetBits ? "is-vpn" : "is-off"}>{cur ? b : k < VA_BITS - offsetBits ? "V" : "O"}</span>
            ))}
          </span>
          <span className="tlb-addr-label">{VA_BITS - offsetBits} VPN bits · {offsetBits} offset bits{cur ? ` → VPN ${cur.vpn}, offset ${cur.offset}` : ""}</span>
        </div>

        <div className="tlb-grid">
          <div className="tlb-pages" role="img" aria-label="Pages touched by the array">
            {Array.from({ length: lastPage - firstPage + 1 }, (_, k) => firstPage + k).map((vpn) => {
              const elems = accesses.filter((a) => a.vpn === vpn && a.pass === 0);
              return (
                <div key={vpn} className={`tlb-page${cur?.vpn === vpn ? " is-current" : ""}`}>
                  <span className="tlb-page-label">VPN {vpn}</span>
                  <div className="tlb-elems">
                    {elems.map((a) => {
                      const state = shown.filter((s) => s.i === a.i).pop();
                      return (
                        <span key={a.i} className={`tlb-elem${state ? (state.hit ? " is-hit" : " is-miss") : ""}${cur?.i === a.i ? " is-current" : ""}`}>a[{a.i}]</span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="tlb-box">
            <strong>TLB ({TLB_SIZE} entries, LRU)</strong>
            <ol>
              {Array.from({ length: TLB_SIZE }, (_, k) => (cur ? cur.tlb : accesses[accesses.length - 1]?.tlb ?? [])[k]).map((vpn, k) => (
                <li key={k} className={vpn === undefined ? "is-empty" : cur?.vpn === vpn ? (cur.hit ? "is-hit" : "is-miss") : undefined}>
                  {vpn === undefined ? "empty" : `VPN ${vpn} → PFN ${(vpn * 7 + 3) % 32}`}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <dl className="net-kv">
          <div><dt>Accesses</dt><dd>{shown.length}</dd></div>
          <div><dt>TLB hits / misses</dt><dd>{hits} / {shown.length - hits}</dd></div>
          <div><dt>Hit rate</dt><dd>{shown.length ? `${Math.round((hits / shown.length) * 100)}%` : "—"}</dd></div>
        </dl>
        <p className="net-note">
          {cur
            ? cur.hit
              ? `Hit: VPN ${cur.vpn} was already cached, so translation is free.`
              : `Miss: the hardware (or OS) walks the page table for VPN ${cur.vpn}, then caches it. The next accesses to that page will hit.`
            : `Only the first access to each page misses (spatial locality). Bigger pages mean fewer misses; ${passes === 2 ? "on the second pass, pages still in the TLB hit straight away (temporal locality)" : "a second pass shows temporal locality, as long as the pages still fit in the TLB"}.`}
        </p>
      </WidgetFrame>
    </div>
  );
}
