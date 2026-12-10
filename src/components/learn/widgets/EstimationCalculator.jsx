import { useState } from "react";
import WidgetFrame, { Slider, formatBytes, formatNumber } from "./WidgetFrame.jsx";

const presets = {
  social: { label: "Social feed", dau: 150e6, writes: 2, ratio: 50, size: 1000, years: 5 },
  shortener: { label: "URL shortener", dau: 20e6, writes: 5, ratio: 10, size: 0.1, years: 10 },
  chat: { label: "Chat app", dau: 50e6, writes: 40, ratio: 1, size: 0.1, years: 3 },
};

// DAU and object size use a log slider so small and huge values are both reachable.
const toLog = (v) => Math.log10(v);
const fromLog = (v) => 10 ** v;

export default function EstimationCalculator() {
  const [v, setV] = useState(presets.social);
  const set = (key) => (value) => setV((s) => ({ ...s, label: "Custom", [key]: value }));

  const writesPerDay = v.dau * v.writes;
  const writeQps = writesPerDay / 86400;
  const peakWrite = writeQps * 2;
  const readQps = writeQps * v.ratio;
  const dailyBytes = writesPerDay * v.size * 1000;
  const totalBytes = dailyBytes * 365 * v.years;

  return (
    <WidgetFrame
      title="Back-of-the-envelope calculator"
      tag="Calculator"
      hint="Pick a preset or drag the inputs. Watch how one assumption ripples through QPS and storage."
    >
      <div className="preset-row">
        {Object.entries(presets).map(([key, p]) => (
          <button type="button" key={key} className={`chip${v.label === p.label ? " is-active" : ""}`} onClick={() => setV(p)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="calc-grid">
        <div className="calc-inputs">
          <Slider label="Daily active users" min={5} max={9} step={0.05} value={toLog(v.dau)} onChange={(x) => set("dau")(Math.round(fromLog(x)))} format={() => formatNumber(v.dau)} />
          <Slider label="Writes per user per day" min={1} max={100} value={v.writes} onChange={set("writes")} />
          <Slider label="Reads per write" min={1} max={200} value={v.ratio} onChange={set("ratio")} format={(x) => `${x} : 1`} />
          <Slider label="Average write size" min={-1} max={4} step={0.05} value={toLog(v.size)} onChange={(x) => set("size")(fromLog(x))} format={() => formatBytes(v.size * 1000)} />
          <Slider label="Retention (years)" min={1} max={10} value={v.years} onChange={set("years")} />
        </div>
        <div className="calc-outputs">
          <div className="calc-result">
            <span>Average write QPS</span>
            <strong>{formatNumber(writeQps)}</strong>
            <small>{formatNumber(v.dau)} × {v.writes} ÷ 86,400 s</small>
          </div>
          <div className="calc-result">
            <span>Peak write QPS</span>
            <strong>{formatNumber(peakWrite)}</strong>
            <small>≈ 2 × average (a common rule of thumb)</small>
          </div>
          <div className="calc-result">
            <span>Read QPS</span>
            <strong>{formatNumber(readQps)}</strong>
            <small>write QPS × {v.ratio}</small>
          </div>
          <div className="calc-result">
            <span>New data per day</span>
            <strong>{formatBytes(dailyBytes)}</strong>
            <small>{formatNumber(writesPerDay)} writes × {formatBytes(v.size * 1000)}</small>
          </div>
          <div className="calc-result is-wide">
            <span>Storage for {v.years} year{v.years > 1 ? "s" : ""}</span>
            <strong>{formatBytes(totalBytes)}</strong>
            <small>daily × 365 × {v.years} (before replication, often ×3)</small>
          </div>
        </div>
      </div>
    </WidgetFrame>
  );
}
