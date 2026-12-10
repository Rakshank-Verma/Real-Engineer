import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

// 32-bit FNV-1a, mapped onto the ring as a fraction of a full turn.
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Extra avalanche so similar names spread out around the ring.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 0x100000000;
}

const KEYS = ["alice", "bob", "carol", "dave", "erin", "frank", "grace", "heidi", "ivan", "judy", "mallory", "nina", "oscar", "peggy", "rupert", "sybil", "trent", "victor", "walter", "zoe"];
const COLORS = ["#3158d5", "#c0673b", "#2f8a62", "#8a5cc7", "#c79a1e", "#c2416b", "#1f8fa3", "#6b7a3a"];
const ALL_SERVERS = ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"];

function buildRing(servers, vnodes) {
  const points = [];
  servers.forEach((server) => {
    for (let v = 0; v < vnodes; v += 1) points.push({ server, pos: hash(`${server}#${v}`), v });
  });
  return points.sort((a, b) => a.pos - b.pos);
}

// Walk clockwise from the key's position to the first server point.
function owner(ring, pos) {
  return (ring.find((p) => p.pos >= pos) ?? ring[0]).server;
}

const R = 130;
const C = 160;
const polar = (frac, r = R) => {
  const a = frac * Math.PI * 2 - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};

export default function HashRingSim() {
  const [servers, setServers] = useState(["s0", "s1", "s2", "s3"]);
  const [vnodes, setVnodes] = useState(1);
  const [moved, setMoved] = useState({ keys: new Set(), modulo: 0, action: null });

  const ring = useMemo(() => buildRing(servers, vnodes), [servers, vnodes]);
  const keys = useMemo(
    () => KEYS.map((name) => ({ name, pos: hash(`key:${name}`), owner: owner(ring, hash(`key:${name}`)) })),
    [ring],
  );
  const colorOf = (server) => COLORS[ALL_SERVERS.indexOf(server)];

  function change(nextServers, action) {
    const before = Object.fromEntries(keys.map((k) => [k.name, k.owner]));
    const nextRing = buildRing(nextServers, vnodes);
    const movedKeys = new Set(KEYS.filter((name) => owner(nextRing, hash(`key:${name}`)) !== before[name]));
    // Compare with naive `hash(key) % n` placement.
    const modulo = KEYS.filter((name) => {
      const h = Math.floor(hash(`key:${name}`) * 0x100000000);
      return servers[h % servers.length] !== nextServers[h % nextServers.length];
    }).length;
    setMoved({ keys: movedKeys, modulo, action });
    setServers(nextServers);
  }

  function addServer() {
    const next = ALL_SERVERS.find((s) => !servers.includes(s));
    if (next) change([...servers, next], `Added ${next}`);
  }

  function removeServer() {
    if (servers.length <= 2) return;
    const victim = servers[servers.length - 1];
    change(servers.slice(0, -1), `Removed ${victim}`);
  }

  function changeVnodes(v) {
    setVnodes(v);
    setMoved({ keys: new Set(), modulo: 0, action: null });
  }

  const load = servers.map((s) => ({ server: s, count: keys.filter((k) => k.owner === s).length }));

  return (
    <WidgetFrame
      title="Consistent hashing ring"
      tag="Simulation"
      hint="Keys walk clockwise to the next server. Add or remove a server and see which keys move. Then turn on virtual nodes and compare the balance."
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={addServer} disabled={servers.length >= ALL_SERVERS.length}>Add server</button>
          <button type="button" className="btn btn-ghost" onClick={removeServer} disabled={servers.length <= 2}>Remove server</button>
          <Segmented
            label="Virtual nodes per server"
            value={vnodes}
            onChange={changeVnodes}
            options={[{ value: 1, label: "1 point each" }, { value: 3, label: "3 vnodes" }, { value: 12, label: "12 vnodes" }]}
          />
        </>
      }
    >
      <div className="ring-grid">
        <svg viewBox="0 0 320 320" className="ring-svg" role="img" aria-label={`Hash ring with ${servers.length} servers and ${KEYS.length} keys`}>
          <circle cx={C} cy={C} r={R} className="ring-track" />
          {ring.map((p, i) => {
            // The arc between the previous point and this one belongs to this server.
            const prev = ring[(i - 1 + ring.length) % ring.length];
            let from = prev.pos;
            if (from >= p.pos) from -= 1;
            const [x1, y1] = polar(from, R);
            const [x2, y2] = polar(p.pos, R);
            const large = p.pos - from > 0.5 ? 1 : 0;
            return (
              <path
                key={`${p.server}-${p.v}-arc`}
                d={`M${x1},${y1} A${R},${R} 0 ${large} 1 ${x2},${y2}`}
                stroke={colorOf(p.server)}
                className="ring-arc"
              />
            );
          })}
          {keys.map((k) => {
            const [x, y] = polar(k.pos, R - 22);
            const isMoved = moved.keys.has(k.name);
            return (
              <motion.g key={k.name} initial={false} animate={{ x, y }}>
                {isMoved && <circle r="9" className="ring-key-pulse" />}
                <circle r={isMoved ? 5.5 : 4} fill={colorOf(k.owner)} className="ring-key" />
              </motion.g>
            );
          })}
          {ring.map((p) => {
            const [x, y] = polar(p.pos, R);
            return (
              <motion.g key={`${p.server}-${p.v}`} initial={{ scale: 0 }} animate={{ scale: 1, x, y }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
                <circle r={vnodes > 3 ? 6 : 11} fill={colorOf(p.server)} className="ring-server" />
                {vnodes <= 3 && <text y="3.5" textAnchor="middle" className="ring-server-text">{p.server.slice(1)}</text>}
              </motion.g>
            );
          })}
          <text x={C} y={C - 4} textAnchor="middle" className="ring-center">{servers.length} servers</text>
          <text x={C} y={C + 14} textAnchor="middle" className="ring-center-sub">{KEYS.length} keys</text>
        </svg>

        <div className="ring-side">
          <div className="ring-moved" aria-live="polite">
            {moved.action ? (
              <>
                <span>{moved.action}</span>
                <strong>{moved.keys.size} of {KEYS.length} keys moved</strong>
                <small>Plain <code>hash % n</code> would have moved {moved.modulo}.</small>
              </>
            ) : (
              <>
                <span>Ready</span>
                <strong>Add or remove a server</strong>
                <small>Moved keys pulse on the ring.</small>
              </>
            )}
          </div>
          <span className="ring-load-title">Keys per server</span>
          <ul className="ring-load">
            {load.map(({ server, count }) => (
              <li key={server}>
                <span className="ring-swatch" style={{ background: colorOf(server) }} />
                <span className="ring-load-name">{server}</span>
                <span className="ring-load-track">
                  <motion.span animate={{ width: `${(count / KEYS.length) * 100}%` }} style={{ background: colorOf(server) }} />
                </span>
                <span className="ring-load-count">{count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </WidgetFrame>
  );
}
