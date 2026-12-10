export default function WidgetFrame({ title, tag = "Try it", hint, children, actions }) {
  return (
    <section className="widget" aria-label={title}>
      <div className="widget-top">
        <span className="widget-title">
          <span className="live-dot" aria-hidden="true" /> {title}
        </span>
        <span className="widget-tag">{tag}</span>
      </div>
      {hint && <p className="widget-hint">{hint}</p>}
      <div className="widget-body">{children}</div>
      {actions && <div className="widget-actions">{actions}</div>}
    </section>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, format = (v) => v }) {
  return (
    <label className="slider">
      <span className="slider-row">
        <span>{label}</span>
        <output>{format(value)}</output>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          type="button"
          role="radio"
          aria-checked={value === opt.value}
          key={opt.value}
          className={value === opt.value ? "is-active" : undefined}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function formatNumber(n) {
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${(n / 1e12).toFixed(abs >= 1e13 ? 0 : 1)}T`;
  if (abs >= 1e9) return `${(n / 1e9).toFixed(abs >= 1e10 ? 0 : 1)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(abs >= 1e7 ? 0 : 1)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}K`;
  if (abs >= 10 || abs === 0) return `${Math.round(n)}`;
  return n.toFixed(1);
}

export function formatBytes(bytes) {
  const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}
