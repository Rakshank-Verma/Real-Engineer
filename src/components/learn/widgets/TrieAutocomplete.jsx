import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame, { Segmented } from "./WidgetFrame.jsx";

const WORDS = { tree: 10, trie: 18, true: 35, try: 29, toy: 14, top: 40, wish: 25, win: 50, wind: 22, wine: 31 };
const SLOT = 52;
const LEVEL = 50;

function buildTrie() {
  const root = { id: "", char: "", children: {}, freq: 0 };
  Object.entries(WORDS).forEach(([word, freq]) => {
    let node = root;
    for (const ch of word) {
      node.children[ch] ??= { id: node.id + ch, char: ch, children: {}, freq: 0 };
      node = node.children[ch];
    }
    node.freq = freq;
  });
  // Lay out leaves left to right; parents sit above the middle of their children.
  let slot = 0;
  const nodes = [];
  const edges = [];
  const place = (node, depth) => {
    const kids = Object.keys(node.children).sort().map((k) => node.children[k]);
    kids.forEach((k) => place(k, depth + 1));
    node.x = kids.length ? (kids[0].x + kids[kids.length - 1].x) / 2 : 30 + SLOT * slot++;
    node.y = 26 + depth * LEVEL;
    nodes.push(node);
    kids.forEach((k) => edges.push([node, k]));
  };
  place(root, 0);
  return { nodes, edges, width: 30 + SLOT * slot };
}

function wordsUnder(prefix) {
  return Object.entries(WORDS)
    .filter(([w]) => w.startsWith(prefix))
    .sort((a, b) => b[1] - a[1]);
}

export default function TrieAutocomplete() {
  const [query, setQuery] = useState("t");
  const [k, setK] = useState(3);
  const { nodes, edges, width } = useMemo(buildTrie, []);
  const prefix = query.toLowerCase().replace(/[^a-z]/g, "");
  const exists = nodes.some((n) => n.id === prefix);
  const matches = exists ? wordsUnder(prefix) : [];
  const top = matches.slice(0, k);
  const subtreeSize = exists ? nodes.filter((n) => n.id.startsWith(prefix)).length : 0;

  const stateOf = (node) => {
    if (!exists) return prefix.startsWith(node.id) ? "path" : "";
    if (node.id === prefix) return "target";
    if (prefix.startsWith(node.id)) return "path";
    if (node.id.startsWith(prefix)) return "sub";
    return "";
  };

  return (
    <WidgetFrame
      title="Trie autocomplete"
      tag="Try it"
      hint="Type a prefix. The highlighted path is the walk down the trie; the shaded subtree holds every candidate. Numbers are query frequencies."
      actions={<Segmented label="Top k" value={k} onChange={setK} options={[{ value: 2, label: "Top 2" }, { value: 3, label: "Top 3" }, { value: 5, label: "Top 5" }]} />}
    >
      <div className="trie-search">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5" /><path d="m12.3 12.3 4.7 4.7" /></svg>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try “tr”, “wi” or “to”" aria-label="Search prefix" maxLength={8} />
        <AnimatePresence>
          {prefix && (
            <motion.ul className="trie-suggest" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {top.length === 0 && <li className="trie-none">No suggestions for “{prefix}”</li>}
              {top.map(([word, freq]) => (
                <motion.li key={word} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <span><b>{word.slice(0, prefix.length)}</b>{word.slice(prefix.length)}</span>
                  <small>{freq}</small>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
      <div className="trie-canvas">
        <svg viewBox={`0 0 ${width} 290`} className="trie-svg" role="img" aria-label={`Trie of ${Object.keys(WORDS).length} words`}>
          {edges.map(([a, b]) => {
            const st = stateOf(b);
            return <line key={b.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`trie-edge is-${st || "idle"}`} />;
          })}
          {nodes.map((n) => {
            const st = stateOf(n);
            return (
              <g key={n.id || "root"} transform={`translate(${n.x} ${n.y})`}>
                <motion.circle r="14" className={`trie-node is-${st || "idle"}${n.freq ? " is-word" : ""}`} animate={{ scale: st === "target" ? 1.15 : 1 }} />
                <text y="4.5" textAnchor="middle" className="trie-char">{n.char || "∅"}</text>
                {n.freq > 0 && <text y="30" textAnchor="middle" className="trie-freq">{n.freq}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="trie-cost">
        <span>Prefix walk: <b>{prefix.length}</b> step{prefix.length === 1 ? "" : "s"}</span>
        <span>Without cached results: scan <b>{subtreeSize}</b> nodes, sort <b>{matches.length}</b> words</span>
        <span>With top-{k} cached at each node: <b>1</b> lookup</span>
      </div>
    </WidgetFrame>
  );
}
