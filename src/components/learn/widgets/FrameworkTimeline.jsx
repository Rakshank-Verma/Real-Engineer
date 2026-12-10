import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WidgetFrame from "./WidgetFrame.jsx";
import Rich from "../Rich.jsx";

// steps: [{ title, minutes: [min, max], goal, dos: [], donts: [] }]
export default function FrameworkTimeline({ steps, total = 45 }) {
  const [active, setActive] = useState(0);
  const step = steps[active];
  const mids = steps.map((s) => (s.minutes[0] + s.minutes[1]) / 2);
  const sum = mids.reduce((a, b) => a + b, 0);

  return (
    <WidgetFrame title={`A ${total}-minute session, step by step`} tag="Timeline" hint="Select a step to see what good looks like.">
      <div className="timeline-bar" role="tablist" aria-label="Interview steps">
        {steps.map((s, i) => (
          <button
            key={s.title}
            type="button"
            role="tab"
            aria-selected={i === active}
            className={`timeline-seg seg-${i}${i === active ? " is-active" : ""}`}
            style={{ flexGrow: mids[i] / sum }}
            onClick={() => setActive(i)}
          >
            <span className="timeline-seg-num">0{i + 1}</span>
            <span className="timeline-seg-title">{s.title}</span>
            <span className="timeline-seg-time">{s.minutes[0]}–{s.minutes[1]} min</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={active}
          className="timeline-detail"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          <p className="timeline-goal"><Rich text={step.goal} /></p>
          <div className="compare" style={{ "--cols": 2 }}>
            <div className="compare-col tone-green">
              <span className="compare-title">Do</span>
              <ul>{step.dos.map((d) => <li key={d} className="is-pro"><Rich text={d} /></li>)}</ul>
            </div>
            <div className="compare-col tone-rose">
              <span className="compare-title">Avoid</span>
              <ul>{step.donts.map((d) => <li key={d} className="is-con"><Rich text={d} /></li>)}</ul>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </WidgetFrame>
  );
}
