import { useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { formatBytes, formatNumber } from "./WidgetFrame.jsx";

const MAX_ZOOM = 21;
const TILE_BYTES = 100_000; // ~100 KB per 256 × 256 PNG tile
const EARTH_M_PER_PX = 156_543.03; // metres per pixel at the equator at zoom 0

// A cheap, stable "how much of this tile is land" estimate, so the view looks like a map
// and shows why ocean tiles compress so well.
function land(z, x, y) {
  let h = (z * 73856093) ^ (x * 19349663) ^ (y * 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  const noise = (h >>> 0) / 2 ** 32;
  const n = 2 ** z;
  const lat = (y + 0.5) / n; // 0 north … 1 south
  const band = lat > 0.12 && lat < 0.78 ? 0.6 : 0.25;
  return Math.min(1, Math.max(0, noise * 0.8 + band - 0.3));
}

export default function MapTileSim() {
  const [tile, setTile] = useState({ z: 0, x: 0, y: 0 });
  const [path, setPath] = useState([]);

  const { z, x, y } = tile;
  const tilesAtZoom = 4 ** z;
  const total = (4 ** (z + 1) - 1) / 3; // every level from 0 to z
  const metresPerPx = EARTH_M_PER_PX / 2 ** z;
  const canZoom = z < MAX_ZOOM;

  function zoomInto(cx, cy) {
    if (!canZoom) return;
    setPath((p) => [...p, tile]);
    setTile({ z: z + 1, x: x * 2 + cx, y: y * 2 + cy });
  }

  function zoomOut() {
    if (path.length === 0) return;
    setTile(path[path.length - 1]);
    setPath(path.slice(0, -1));
  }

  const children = [0, 1].flatMap((cy) => [0, 1].map((cx) => ({ cx, cy, z: z + 1, x: x * 2 + cx, y: y * 2 + cy })));

  return (
    <WidgetFrame
      title="Map tile pyramid"
      tag="Simulation"
      hint="Each zoom level splits every tile into four. Click a quadrant to zoom in and watch the tile count, the resolution and the storage bill grow by 4× per level."
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={zoomOut} disabled={path.length === 0}>Zoom out</button>
          <button type="button" className="btn btn-text" onClick={() => { setTile({ z: 0, x: 0, y: 0 }); setPath([]); }} disabled={z === 0}>Back to the world</button>
          <span className="tile-url"><code>GET /tiles/{z}/{x}/{y}.png</code></span>
        </>
      }
    >
      <div className="tile-grid">
        <div className="tile-view">
          <motion.div key={`${z}/${x}/${y}`} className="tile-quads" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.35 }}>
            {children.map((c) => {
              const l = land(c.z, c.x, c.y);
              return (
                <button
                  type="button"
                  key={`${c.cx}${c.cy}`}
                  className="tile-quad"
                  style={{ "--land": l }}
                  onClick={() => zoomInto(c.cx, c.cy)}
                  disabled={!canZoom}
                  aria-label={`Zoom into tile ${c.z}/${c.x}/${c.y}`}
                >
                  <span className="tile-key">{c.z}/{c.x}/{c.y}</span>
                  <span className="tile-kind">{l < 0.15 ? "ocean: compresses to almost nothing" : l > 0.7 ? "dense detail" : "coast & roads"}</span>
                </button>
              );
            })}
          </motion.div>
          <div className="tile-zoombar" aria-hidden="true">
            {Array.from({ length: MAX_ZOOM + 1 }, (_, i) => (
              <span key={i} className={i <= z ? "is-on" : undefined} />
            ))}
          </div>
        </div>

        <dl className="tile-stats">
          <div><dt>Zoom level</dt><dd>{z}</dd></div>
          <div><dt>Tiles at this level</dt><dd>{formatNumber(tilesAtZoom)}<small>{z <= 3 ? ` (${tilesAtZoom.toLocaleString()})` : " = 4^" + z}</small></dd></div>
          <div><dt>Ground resolution</dt><dd>{metresPerPx >= 1000 ? `${(metresPerPx / 1000).toFixed(1)} km` : metresPerPx >= 1 ? `${metresPerPx.toFixed(1)} m` : `${Math.round(metresPerPx * 100)} cm`}<small> per pixel</small></dd></div>
          <div><dt>This level, raw</dt><dd>{formatBytes(tilesAtZoom * TILE_BYTES)}</dd></div>
          <div><dt>Levels 0–{z}, raw</dt><dd>{formatBytes(total * TILE_BYTES)}</dd></div>
          <div className="is-accent"><dt>If ~90% is ocean or empty</dt><dd>≈ {formatBytes(total * TILE_BYTES * 0.1)}</dd></div>
        </dl>
      </div>
      <p className="tile-note">
        {z < 10
          ? "Low zoom levels are tiny. The cost lives at the top of the pyramid: zoom 21 alone has 4.4 trillion tiles."
          : z < MAX_ZOOM
            ? "Every level now costs four times the one before. This is why tiles are pre-rendered once, stored in object storage and served from a CDN."
            : "Zoom 21: about 7.5 cm per pixel. Most of these tiles show ocean, desert or forest, so real storage is far below the raw figure."}
      </p>
    </WidgetFrame>
  );
}
