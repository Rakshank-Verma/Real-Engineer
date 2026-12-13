import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import NodeIcon, { kindTone } from "./NodeIcon.jsx";
import Rich from "./Rich.jsx";
import usePrefersReducedMotion from "../../hooks/usePrefersReducedMotion.js";

const NODE_W = 150;
const NODE_H = 54;
const GROUP_GAP = 0.75; // seconds between sequential hops
const TRAVEL = 0.95; // seconds a packet spends on one edge
const RIPPLE = 0.5; // seconds an arrival ripple lasts
const REST = 1.1; // pause before the sequence repeats
const AUTOPLAY_MS = 6000;
const TRAIL = [0.05, 0.1, 0.15, 0.2]; // trailing sparks, as fractions of the edge behind the packet

// Grow a node to fit its text (13px label, 10.5px subtitle) so labels never spill out.
export function size(node) {
  const text = Math.max(node.label.length * 7.4, (node.sub?.length ?? 0) * 5.7);
  return { w: Math.max(node.w ?? NODE_W, Math.ceil(48 + text + 14)), h: node.h ?? NODE_H };
}

// Pick the sides of two boxes that face each other and join them with a smooth curve.
function edgeGeometry(a, b) {
  const sa = size(a);
  const sb = size(b);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const horizontal = Math.abs(dx) / ((sa.w + sb.w) / 2) >= Math.abs(dy) / ((sa.h + sb.h) / 2);
  let p0;
  let p3;
  let p1;
  let p2;
  if (horizontal) {
    const dir = Math.sign(dx) || 1;
    p0 = [a.x + (dir * sa.w) / 2, a.y];
    p3 = [b.x - (dir * sb.w) / 2, b.y];
    const mx = (p0[0] + p3[0]) / 2;
    p1 = [mx, p0[1]];
    p2 = [mx, p3[1]];
  } else {
    const dir = Math.sign(dy) || 1;
    p0 = [a.x, a.y + (dir * sa.h) / 2];
    p3 = [b.x, b.y - (dir * sb.h) / 2];
    const my = (p0[1] + p3[1]) / 2;
    p1 = [p0[0], my];
    p2 = [p3[0], my];
  }
  const d = `M${p0[0]},${p0[1]} C${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`;
  const mid = [
    (p0[0] + 3 * p1[0] + 3 * p2[0] + p3[0]) / 8,
    (p0[1] + 3 * p1[1] + 3 * p2[1] + p3[1]) / 8,
  ];
  return { d, mid };
}

function edgeKey(a, b) {
  return `${a}~${b}`;
}

// Resolve which nodes are on screen at a step: each step may add or remove nodes.
function visibleAt(steps, index) {
  const set = new Set();
  for (let i = 0; i <= index; i += 1) {
    (steps[i].add ?? []).forEach((id) => set.add(id));
    (steps[i].remove ?? []).forEach((id) => set.delete(id));
  }
  return set;
}

// The first step at which each node appears.
function introductions(steps) {
  const first = {};
  steps.forEach((s, i) =>
    (s.add ?? []).forEach((id) => {
      if (first[id] == null) first[id] = i;
    }),
  );
  return first;
}

function normaliseFlows(flows = []) {
  return flows.map((group) => (Array.isArray(group) ? group : [group]));
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export default function FlowDiagram({ diagram, title = "Interactive walkthrough" }) {
  const { nodes, edges, steps, width = 820, height = 400 } = diagram;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState(null);
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef(null);
  const pathRefs = useRef({});
  const packetRefs = useRef([]);
  const inView = useRef(true);

  const nodeMap = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const firstStep = useMemo(() => introductions(steps), [steps]);
  const edgeList = useMemo(
    () =>
      edges.map(([from, to, opts = {}]) => ({
        from,
        to,
        ...opts,
        key: edgeKey(from, to),
        ...edgeGeometry(nodeMap[from], nodeMap[to]),
      })),
    [edges, nodeMap],
  );

  const current = steps[step];
  const visible = useMemo(() => visibleAt(steps, step), [steps, step]);
  const added = new Set(current.add ?? []);
  const focus = new Set(current.focus ?? []);
  const hidden = new Set((current.hideEdges ?? []).map(([a, b]) => edgeKey(a, b)));
  const groups = normaliseFlows(current.flows);

  // Each hop "a>b" travels along edge a~b, or backwards along b~a.
  const packets = [];
  groups.forEach((group, groupIndex) => {
    group.forEach((hop) => {
      const [a, b] = hop.split(">");
      const forward = edgeList.find((e) => e.key === edgeKey(a, b));
      const backward = edgeList.find((e) => e.key === edgeKey(b, a));
      if (forward) packets.push({ edge: forward.key, reverse: false, groupIndex });
      else if (backward) packets.push({ edge: backward.key, reverse: true, groupIndex });
    });
  });
  const activeEdges = new Map(packets.map((p) => [p.edge, p.reverse]));

  // An edge shows when both ends are visible and the step is inside its optional [since, until) range.
  function isShown(edge) {
    if (!visible.has(edge.from) || !visible.has(edge.to) || hidden.has(edge.key)) return false;
    if (edge.since != null && step < edge.since) return false;
    if (edge.until != null && step >= edge.until) return false;
    return true;
  }
  const cycle = groups.length ? (groups.length - 1) * GROUP_GAP + TRAVEL + RIPPLE + REST : 1;

  // Drive packets, their trails and arrival ripples with one animation frame loop, writing straight to the DOM.
  useEffect(() => {
    if (reduced || packets.length === 0) return undefined;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (!inView.current) return;
      const t = ((now - start) / 1000) % cycle;
      packets.forEach((packet, i) => {
        const el = packetRefs.current[i];
        const path = pathRefs.current[packet.edge];
        if (!el || !path) return;
        const length = path.getTotalLength();
        const at = (p) => path.getPointAtLength(length * (packet.reverse ? 1 - p : p));
        const local = t - packet.groupIndex * GROUP_GAP;
        const head = el.querySelector(".flow-packet-head");
        const sparks = el.querySelectorAll(".flow-packet-spark");
        const ripple = el.querySelector(".flow-packet-ripple");

        if (local >= 0 && local <= TRAVEL) {
          const progress = ease(local / TRAVEL);
          const p = at(progress);
          head.setAttribute("transform", `translate(${p.x} ${p.y})`);
          head.setAttribute("opacity", "1");
          sparks.forEach((spark, k) => {
            const back = progress - TRAIL[k];
            if (back <= 0) {
              spark.setAttribute("opacity", "0");
              return;
            }
            const q = at(back);
            spark.setAttribute("transform", `translate(${q.x} ${q.y})`);
            spark.setAttribute("opacity", String(0.6 - k * 0.13));
          });
        } else {
          head.setAttribute("opacity", "0");
          sparks.forEach((spark) => spark.setAttribute("opacity", "0"));
        }

        // A ripple spreads from the end of the edge as the packet arrives.
        const since = local - TRAVEL;
        if (since >= 0 && since <= RIPPLE) {
          const k = since / RIPPLE;
          const end = at(1);
          ripple.setAttribute("transform", `translate(${end.x} ${end.y})`);
          ripple.setAttribute("r", String(5 + 20 * k));
          ripple.setAttribute("opacity", String(0.6 * (1 - k)));
        } else {
          ripple.setAttribute("opacity", "0");
        }
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // packets are derived from `step`; re-run whenever the step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, reduced, cycle]);

  // Stop animating when the diagram scrolls out of view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    if (step >= steps.length - 1) {
      setPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => setStep((s) => Math.min(s + 1, steps.length - 1)), AUTOPLAY_MS);
    return () => clearTimeout(timer);
  }, [playing, step, steps.length]);

  // Close the details card if its component leaves the diagram.
  useEffect(() => {
    if (selected && !visible.has(selected)) setSelected(null);
  }, [selected, visible]);

  const go = useCallback(
    (next) => setStep(Math.max(0, Math.min(steps.length - 1, next))),
    [steps.length],
  );

  function onKeyDown(event) {
    if (event.key === "Escape" && selected) {
      event.preventDefault();
      setSelected(null);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setPlaying(false);
      go(step + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setPlaying(false);
      go(step - 1);
    }
  }

  function togglePlay() {
    if (!playing && step >= steps.length - 1) setStep(0);
    setPlaying((p) => !p);
  }

  function select(id) {
    setPlaying(false);
    setSelected((s) => (s === id ? null : id));
  }

  const picked = selected ? nodeMap[selected] : null;
  const neighbours = picked
    ? edgeList
        .filter((e) => isShown(e) && (e.from === picked.id || e.to === picked.id))
        .map((e) => nodeMap[e.from === picked.id ? e.to : e.from])
        .filter((n, i, all) => all.indexOf(n) === i)
    : [];

  return (
    <figure className="flow" ref={rootRef} onKeyDown={onKeyDown}>
      <div className="flow-top">
        <span className="flow-title">
          <span className="live-dot" aria-hidden="true" /> {title}
        </span>
        <span className="flow-top-right">
          <span className="flow-hint">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M7 3v10.5l2.7-2.4 2 4.4 2.1-1-2-4.3h3.7L7 3Z" />
            </svg>
            Click any component for details
          </span>
          <span className="flow-count">
            Step {step + 1} / {steps.length}
          </span>
        </span>
      </div>

      <div className="flow-canvas-wrap">
        <div className="flow-stage" style={{ minWidth: Math.min(width, 640) }}>
          <svg
            className="flow-canvas"
            viewBox={`0 0 ${width} ${height}`}
            role="group"
            aria-label={`${current.title}. ${current.text.replace(/[`*]/g, "")}`}
          >
            <defs>
              <pattern id="flow-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" className="flow-grid-dot" />
              </pattern>
              <radialGradient id="flow-glow">
                <stop offset="0%" className="flow-glow-in" />
                <stop offset="100%" className="flow-glow-out" />
              </radialGradient>
            </defs>
            <rect width={width} height={height} fill="url(#flow-grid)" onClick={() => setSelected(null)} />

            {edgeList.map((edge) => {
              const shown = isShown(edge);
              const active = activeEdges.has(edge.key);
              const linked = picked && (edge.from === picked.id || edge.to === picked.id);
              return (
                <g
                  key={edge.key}
                  className={`flow-edge${active ? " is-active" : ""}${linked ? " is-linked" : ""}`}
                  style={{ opacity: shown ? 1 : 0 }}
                >
                  {/* Geometry only: packets measure this path. */}
                  <path
                    ref={(el) => {
                      pathRefs.current[edge.key] = el;
                    }}
                    d={edge.d}
                    className="flow-edge-geom"
                  />
                  {edge.dashed || reduced ? (
                    <path d={edge.d} className={`flow-edge-line${edge.dashed ? " is-dashed" : ""}`} />
                  ) : (
                    <motion.path
                      d={edge.d}
                      className="flow-edge-line"
                      initial={false}
                      animate={{ pathLength: shown ? 1 : 0 }}
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: shown ? 0.15 : 0 }}
                    />
                  )}
                  {active && !reduced && (
                    <path d={edge.d} className={`flow-edge-stream${activeEdges.get(edge.key) ? " is-reverse" : ""}`} />
                  )}
                  {edge.label && shown && (
                    <text x={edge.mid[0]} y={edge.mid[1] - 7} textAnchor="middle" className="flow-edge-label">
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}

            <AnimatePresence>
              {nodes
                .filter((n) => visible.has(n.id))
                .map((node) => {
                  const { w, h } = size(node);
                  const isFocus = focus.has(node.id);
                  const isPicked = selected === node.id;
                  const dim = picked
                    ? !isPicked && !neighbours.includes(node)
                    : focus.size > 0 && !isFocus;
                  return (
                    <g key={node.id} transform={`translate(${node.x - w / 2} ${node.y - h / 2})`}>
                      <motion.g
                        className={`flow-node tone-${node.tone ?? kindTone[node.kind] ?? "ink"}${isFocus ? " is-focus" : ""}${isPicked ? " is-picked" : ""}${added.has(node.id) ? " is-new" : ""}`}
                        initial={reduced ? false : { opacity: 0, scale: 0.6, y: 10 }}
                        animate={{ opacity: dim ? 0.42 : 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.25 } }}
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 260, damping: 20, opacity: { duration: 0.3 } }
                        }
                        whileHover={reduced ? undefined : { y: -2 }}
                        whileTap={reduced ? undefined : { scale: 0.97 }}
                        style={{ transformBox: "fill-box", transformOrigin: "center" }}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isPicked}
                        aria-label={`${node.label}${node.sub ? `, ${node.sub}` : ""}: show details`}
                        onClick={() => select(node.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            select(node.id);
                          }
                        }}
                      >
                        {(isFocus || isPicked) && (
                          <rect className="flow-node-halo" x="-4" y="-4" width={w + 8} height={h + 8} rx="12" />
                        )}
                        <rect className="flow-node-box" width={w} height={h} rx="9" />
                        <rect className="flow-node-chip" x="9" y={h / 2 - 15} width="30" height="30" rx="7" />
                        <NodeIcon kind={node.kind} x="14" y={h / 2 - 10} width="20" height="20" className="flow-node-icon" />
                        <text x="48" y={node.sub ? h / 2 - 2 : h / 2 + 4.5} className="flow-node-label">
                          {node.label}
                        </text>
                        {node.sub && (
                          <text x="48" y={h / 2 + 13} className="flow-node-sub">
                            {node.sub}
                          </text>
                        )}
                        {node.badge && (
                          <g transform={`translate(${w - 8} 8)`}>
                            <circle r="9" className="flow-node-badge" />
                            <text y="3.5" textAnchor="middle" className="flow-node-badge-text">
                              {node.badge}
                            </text>
                          </g>
                        )}
                      </motion.g>
                    </g>
                  );
                })}
            </AnimatePresence>

            {!reduced &&
              packets.map((packet, i) => (
                <g
                  key={`${step}-${i}`}
                  ref={(el) => {
                    packetRefs.current[i] = el;
                  }}
                  className="flow-packet"
                >
                  <circle className="flow-packet-ripple" r="5" opacity="0" />
                  {TRAIL.map((_, k) => (
                    <circle key={k} className="flow-packet-spark" r={4.4 - k * 0.8} opacity="0" />
                  ))}
                  <g className="flow-packet-head" opacity="0">
                    <circle r="15" fill="url(#flow-glow)" />
                    <circle r="5.5" className="flow-packet-core" />
                  </g>
                </g>
              ))}
          </svg>

          <AnimatePresence>
            {picked && (
              <NodeDetails
                key={picked.id}
                node={picked}
                width={width}
                height={height}
                introducedAt={firstStep[picked.id]}
                stepTitle={steps[firstStep[picked.id]]?.title}
                neighbours={neighbours}
                onPick={setSelected}
                onClose={() => setSelected(null)}
                reduced={reduced}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      <figcaption className="flow-caption" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            <strong>{current.title}</strong>
            <p><Rich text={current.text} /></p>
          </motion.div>
        </AnimatePresence>
      </figcaption>

      <div className="flow-controls">
        <div className="flow-buttons">
          <button type="button" className="icon-button" onClick={() => { setPlaying(false); go(step - 1); }} disabled={step === 0} aria-label="Previous step">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg>
          </button>
          <button type="button" className="play-button" onClick={togglePlay} aria-label={playing ? "Pause walkthrough" : "Play walkthrough"}>
            {playing ? (
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 4.5v11M13 4.5v11" /></svg>
            ) : (
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6.5 4.2v11.6L16 10Z" /></svg>
            )}
            {playing ? "Pause" : step >= steps.length - 1 ? "Replay" : "Play"}
          </button>
          <button type="button" className="icon-button" onClick={() => { setPlaying(false); go(step + 1); }} disabled={step === steps.length - 1} aria-label="Next step">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" /></svg>
          </button>
        </div>
        <div className="flow-dots" role="tablist" aria-label="Walkthrough steps">
          {steps.map((s, i) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={i === step}
              aria-label={`Step ${i + 1}: ${s.title}`}
              title={s.title}
              className={`flow-dot${i === step ? " is-active" : ""}${i < step ? " is-done" : ""}`}
              onClick={() => { setPlaying(false); go(i); }}
            >
              {playing && i === step && (
                <span className="flow-dot-fill" style={{ animationDuration: `${AUTOPLAY_MS}ms` }} />
              )}
            </button>
          ))}
        </div>
      </div>
    </figure>
  );
}

// A card anchored to the clicked component that explains its role in this design.
function NodeDetails({ node, width, height, introducedAt, stepTitle, neighbours, onPick, onClose, reduced }) {
  const { h } = size(node);
  const below = node.y < height * 0.5;
  const left = (node.x / width) * 100;
  const top = ((below ? node.y + h / 2 + 10 : node.y - h / 2 - 10) / height) * 100;
  const tone = node.tone ?? kindTone[node.kind] ?? "ink";
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <motion.div
      className={`flow-details tone-${tone}${below ? " is-below" : " is-above"}`}
      role="dialog"
      aria-label={`${node.label} details`}
      // Slide the card sideways in proportion to its anchor so it never leaves the canvas.
      style={{ left: `${left}%`, top: `${top}%`, "--shift": `${-left}%` }}
      initial={reduced ? false : { opacity: 0, y: below ? -8 : 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: below ? -4 : 4, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flow-details-head">
        <span className="flow-details-icon">
          <NodeIcon kind={node.kind} width="20" height="20" />
        </span>
        <div className="flow-details-name">
          <strong>{node.label}</strong>
          {node.sub && <span>{node.sub}</span>}
        </div>
        <button type="button" ref={closeRef} className="flow-details-close" onClick={onClose} aria-label="Close details">
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5.5 5.5 9 9m0-9-9 9" /></svg>
        </button>
      </div>
      <p>{node.info ?? "Part of this design. Step through the walkthrough to see how requests reach it."}</p>
      {neighbours.length > 0 && (
        <div className="flow-details-links">
          <span>Connected to</span>
          {neighbours.map((n) => (
            <button type="button" key={n.id} onClick={() => onPick(n.id)}>
              {n.label}
            </button>
          ))}
        </div>
      )}
      {introducedAt != null && (
        <div className="flow-details-foot">
          Added in step {introducedAt + 1}
          {stepTitle ? `: ${stepTitle.replace(/^\d+\.\s*/, "")}` : ""}
        </div>
      )}
    </motion.div>
  );
}
