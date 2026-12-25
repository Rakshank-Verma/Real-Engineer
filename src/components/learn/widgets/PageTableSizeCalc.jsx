import { useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

// Binary units: page tables are sized in powers of two, so 2^22 bytes reads as "4 MB".
function formatBytes(bytes) {
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : Number(value.toFixed(1))} ${units[unit]}`;
}

// How big is a page table? Linear tables versus multi-level tables for a sparse address space.
const PAGE_SIZES = [
  { value: 12, label: "4 KB" },
  { value: 14, label: "16 KB" },
  { value: 16, label: "64 KB" },
];
const VA_OPTIONS = [
  { value: 32, label: "32-bit" },
  { value: 39, label: "39-bit" },
  { value: 48, label: "48-bit" },
];

export default function PageTableSizeCalc() {
  const [vaBits, setVaBits] = useState(32);
  const [pageBits, setPageBits] = useState(12);
  const [pteBytes, setPteBytes] = useState(4);
  const [procs, setProcs] = useState(100);
  const [usedMb, setUsedMb] = useState(20);

  const vpnBits = vaBits - pageBits;
  const entries = 2 ** vpnBits;
  const linear = entries * pteBytes;
  const pageSize = 2 ** pageBits;
  const perTablePage = pageSize / pteBytes;
  const bitsPerLevel = Math.log2(perTablePage);
  const levels = Math.ceil(vpnBits / bitsPerLevel);
  // A process using a few contiguous regions (code, heap, stack): leaf tables cover
  // the used pages; each upper level needs about one page per region.
  const usedPages = Math.ceil((usedMb * 2 ** 20) / pageSize);
  const regions = 3;
  const leafPages = Math.ceil(usedPages / perTablePage) + regions;
  const upperPages = (levels - 1) * regions;
  const multi = (leafPages + upperPages) * pageSize;

  return (
    <WidgetFrame
      title="How big is a page table?"
      tag="Calculator"
      hint="A linear page table needs one entry for every possible virtual page, used or not. A multi-level table only allocates the parts that map something. Change the address size and see why every real system uses multiple levels."
    >
      <div className="net-toolbar">
        <Segmented label="Virtual address size" options={VA_OPTIONS} value={vaBits} onChange={setVaBits} />
        <Segmented label="Page size" options={PAGE_SIZES} value={pageBits} onChange={setPageBits} />
        <Segmented label="Entry size" options={[{ value: 4, label: "4-byte PTE" }, { value: 8, label: "8-byte PTE" }]} value={pteBytes} onChange={setPteBytes} />
      </div>
      <div className="net-controls">
        <Slider label="Processes running" min={1} max={1000} value={procs} onChange={setProcs} format={(v) => v.toLocaleString()} />
        <Slider label="Memory each process actually uses" min={1} max={500} value={usedMb} onChange={setUsedMb} format={(v) => `${v} MB`} />
      </div>
      <div className="pt-compare">
        <div className="pt-col is-bad">
          <span className="pt-col-title">Linear page table</span>
          <strong>{formatBytes(linear)}</strong>
          <span>per process: 2<sup>{vpnBits}</sup> entries × {pteBytes} B</span>
          <span className="pt-total">{formatBytes(linear * procs)} for {procs.toLocaleString()} processes</span>
        </div>
        <div className="pt-col is-good">
          <span className="pt-col-title">{levels}-level page table</span>
          <strong>{formatBytes(multi)}</strong>
          <span>per process: {leafPages + upperPages} table pages ({bitsPerLevel} index bits per level)</span>
          <span className="pt-total">{formatBytes(multi * procs)} for {procs.toLocaleString()} processes</span>
        </div>
      </div>
      <div className="pt-split" aria-label="Virtual address split">
        {Array.from({ length: levels }, (_, i) => {
          const bits = i === 0 ? vpnBits - bitsPerLevel * (levels - 1) : bitsPerLevel;
          return <span key={i} className="is-vpn" style={{ flexGrow: bits }}>L{i + 1}: {bits}</span>;
        })}
        <span className="is-off" style={{ flexGrow: pageBits }}>offset: {pageBits}</span>
      </div>
      <p className="net-note">
        {linear > 2 ** 30
          ? `A linear table for a ${vaBits}-bit space would need ${formatBytes(linear)} per process, more than most machines have. Multi-level tables make the cost proportional to memory actually used, at the price of ${levels} memory lookups on a TLB miss.`
          : `Even at ${formatBytes(linear)} per process, linear tables waste memory on unmapped gaps. A ${levels}-level table costs ${levels} memory lookups on a TLB miss, which is why the TLB matters so much.`}
      </p>
    </WidgetFrame>
  );
}
