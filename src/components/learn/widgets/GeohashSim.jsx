import { useMemo, useState } from "react";
import WidgetFrame, { Segmented, Slider } from "./WidgetFrame.jsx";

const SIZE = 400; // svg units
const AREA_KM = 40; // the map shows a 40 km × 40 km patch of a city
const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

// Deterministic pseudo-random businesses, denser near the centre like a real city.
function makeBusinesses() {
  let seed = 7;
  const rand = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return seed / 2 ** 32;
  };
  return Array.from({ length: 140 }, (_, i) => {
    const r = Math.sqrt(rand()) * 0.48;
    const a = rand() * Math.PI * 2;
    const pull = rand() < 0.6 ? 0.55 : 1;
    return { id: i, x: 0.5 + Math.cos(a) * r * pull, y: 0.5 + Math.sin(a) * r * pull };
  }).filter((b) => b.x > 0 && b.x < 1 && b.y > 0 && b.y < 1);
}

// Geohash interleaves bits, longitude (x) first: even bit counts give square-ish cells.
function grid(bits) {
  const lonBits = Math.ceil(bits / 2);
  const latBits = Math.floor(bits / 2);
  return { cols: 2 ** lonBits, rows: 2 ** latBits, lonBits, latBits };
}

function cellOf(p, g) {
  return { cx: Math.min(g.cols - 1, Math.floor(p.x * g.cols)), cy: Math.min(g.rows - 1, Math.floor((1 - p.y) * g.rows)) };
}

function code(cell, g, bits) {
  const lon = cell.cx.toString(2).padStart(g.lonBits, "0");
  const lat = cell.cy.toString(2).padStart(g.latBits, "0");
  let out = "";
  for (let i = 0; i < bits; i += 1) out += i % 2 === 0 ? lon[i / 2] : lat[(i - 1) / 2];
  return out;
}

export default function GeohashSim() {
  const businesses = useMemo(makeBusinesses, []);
  const [bits, setBits] = useState(6);
  const [radius, setRadius] = useState(4);
  const [mode, setMode] = useState("neighbours");
  const [user, setUser] = useState({ x: 0.43, y: 0.56 });

  const g = grid(bits);
  const cell = cellOf(user, g);
  const binary = code(cell, g, bits);
  const groups = binary.match(/.{1,5}/g) ?? [];
  const base32 = groups.filter((grp) => grp.length === 5).map((grp) => BASE32[parseInt(grp, 2)]).join("");
  const cellW = AREA_KM / g.cols;
  const cellH = AREA_KM / g.rows;

  const searched = [];
  const span = mode === "neighbours" ? 1 : 0;
  for (let dx = -span; dx <= span; dx += 1) {
    for (let dy = -span; dy <= span; dy += 1) {
      const cx = cell.cx + dx;
      const cy = cell.cy + dy;
      if (cx >= 0 && cy >= 0 && cx < g.cols && cy < g.rows) searched.push(`${cx}:${cy}`);
    }
  }
  const searchedSet = new Set(searched);

  const results = businesses.map((b) => {
    const km = Math.hypot(b.x - user.x, b.y - user.y) * AREA_KM;
    const c = cellOf(b, g);
    const inCells = searchedSet.has(`${c.cx}:${c.cy}`);
    const near = km <= radius;
    let status = "far";
    if (near && inCells) status = "found";
    else if (near) status = "missed";
    else if (inCells) status = "filtered";
    return { ...b, status };
  });
  const count = (s) => results.filter((r) => r.status === s).length;
  const found = count("found");
  const missed = count("missed");
  const filtered = count("filtered");

  function place(e) {
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    setUser({ x: Math.min(0.999, Math.max(0.001, p.x / SIZE)), y: Math.min(0.999, Math.max(0.001, p.y / SIZE)) });
  }

  function nudge(e) {
    const step = 0.02;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    setUser((u) => ({ x: Math.min(0.999, Math.max(0.001, u.x + m[0])), y: Math.min(0.999, Math.max(0.001, u.y + m[1])) }));
  }

  const advice =
    Math.min(cellW, cellH) < radius && mode === "neighbours"
      ? `Cells are smaller than the ${radius} km radius, so even the 3 × 3 block can't cover the circle. Use fewer bits (a shorter geohash).`
      : mode === "own"
        ? "Searching only your own cell misses places just across a cell edge, even very close ones."
        : missed === 0
          ? `Your cell plus its 8 neighbours covers the whole circle. The ${filtered} places in those cells but outside the radius are dropped by an exact distance check.`
          : "Some places inside the radius sit outside the searched cells.";

  return (
    <WidgetFrame
      title="Geohash grid explorer"
      tag="Simulation"
      hint="Click the map (or focus it and use the arrow keys) to move yourself. Each extra bit halves the cells. Find a precision where the 3 × 3 block covers your search circle without scanning half the city."
      actions={
        <Segmented
          label="Cells to search"
          value={mode}
          onChange={setMode}
          options={[
            { value: "own", label: "My cell only" },
            { value: "neighbours", label: "My cell + 8 neighbours" },
          ]}
        />
      }
    >
      <div className="geo-grid">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="geo-map"
          role="img"
          aria-label={`City map split into ${g.cols} by ${g.rows} cells. ${found} places found, ${missed} missed.`}
          tabIndex={0}
          onClick={place}
          onKeyDown={nudge}
        >
          <rect width={SIZE} height={SIZE} className="geo-bg" />
          {searched.map((key) => {
            const [cx, cy] = key.split(":").map(Number);
            const own = cx === cell.cx && cy === cell.cy;
            return (
              <rect
                key={key}
                x={(cx / g.cols) * SIZE}
                y={SIZE - ((cy + 1) / g.rows) * SIZE}
                width={SIZE / g.cols}
                height={SIZE / g.rows}
                className={own ? "geo-cell is-own" : "geo-cell"}
              />
            );
          })}
          {Array.from({ length: g.cols - 1 }, (_, i) => (
            <line key={`v${i}`} x1={((i + 1) / g.cols) * SIZE} x2={((i + 1) / g.cols) * SIZE} y1="0" y2={SIZE} className="geo-line" />
          ))}
          {Array.from({ length: g.rows - 1 }, (_, i) => (
            <line key={`h${i}`} y1={((i + 1) / g.rows) * SIZE} y2={((i + 1) / g.rows) * SIZE} x1="0" x2={SIZE} className="geo-line" />
          ))}
          <circle cx={user.x * SIZE} cy={user.y * SIZE} r={(radius / AREA_KM) * SIZE} className="geo-radius" />
          {results.map((b) => (
            <circle key={b.id} cx={b.x * SIZE} cy={b.y * SIZE} r={b.status === "far" ? 2.6 : 3.6} className={`geo-biz is-${b.status}`} />
          ))}
          <g transform={`translate(${user.x * SIZE} ${user.y * SIZE})`} className="geo-user">
            <circle r="9" />
            <circle r="3.5" />
          </g>
        </svg>

        <div className="geo-side">
          <Slider label="Geohash bits" min={2} max={14} value={bits} onChange={setBits} format={(v) => `${v} bits`} />
          <Slider label="Search radius" min={0.5} max={10} step={0.5} value={radius} onChange={setRadius} format={(v) => `${v} km`} />
          <div className="geo-code">
            <span>Your cell</span>
            <code>
              {groups.map((grp, i) => (
                <span key={i} className={grp.length === 5 ? "is-full" : undefined}>{grp}</span>
              ))}
            </code>
            <small>
              {base32 ? <>base32 <strong>{base32}</strong>{bits % 5 ? ` + ${bits % 5} more bits` : ""}</> : "Base32 needs groups of 5 bits"}
            </small>
          </div>
          <dl className="geo-stats">
            <div><dt>Grid</dt><dd>{g.cols} × {g.rows}</dd></div>
            <div><dt>Cell size</dt><dd>{cellW < 1 ? `${Math.round(cellW * 1000)} m` : `${cellW.toFixed(1)} km`} × {cellH < 1 ? `${Math.round(cellH * 1000)} m` : `${cellH.toFixed(1)} km`}</dd></div>
            <div className="is-found"><dt>Found</dt><dd>{found}</dd></div>
            <div className={missed ? "is-missed" : undefined}><dt>Missed</dt><dd>{missed}</dd></div>
          </dl>
          <p className="geo-advice" aria-live="polite">{advice}</p>
          <ul className="geo-legend">
            <li className="is-found">In radius, found</li>
            <li className="is-missed">In radius, missed</li>
            <li className="is-filtered">Scanned, too far</li>
          </ul>
        </div>
      </div>
    </WidgetFrame>
  );
}
