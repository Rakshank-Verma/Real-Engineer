import { useState } from "react";
import { motion } from "framer-motion";
import WidgetFrame from "./WidgetFrame.jsx";

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function encode(n) {
  if (n === 0n) return { code: "0", steps: [{ value: 0n, q: 0n, r: 0 }] };
  const steps = [];
  let value = n;
  let code = "";
  while (value > 0n) {
    const r = Number(value % 62n);
    const q = value / 62n;
    steps.push({ value, q, r });
    code = ALPHABET[r] + code;
    value = q;
  }
  return { code, steps };
}

export default function Base62Encoder() {
  const [input, setInput] = useState("2009215674938");
  const clean = input.replace(/\D/g, "").slice(0, 18);
  const n = clean ? BigInt(clean) : 0n;
  const { code, steps } = encode(n);

  return (
    <WidgetFrame
      title="Base 62 encoder"
      tag="Try it"
      hint="Type a numeric ID from the unique ID generator. Repeated division by 62 turns it into a short code."
      actions={
        <button type="button" className="btn btn-ghost" onClick={() => setInput(String(Math.floor(Math.random() * 3.5e12)))}>
          Random ID
        </button>
      }
    >
      <label className="b62-input">
        <span>Numeric ID</span>
        <input inputMode="numeric" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Numeric ID to encode" />
      </label>
      <div className="b62-grid">
        <ol className="b62-steps">
          {steps.map((s, i) => (
            <motion.li key={`${s.value}-${i}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
              <code>{s.value.toString()} ÷ 62</code>
              <span>= {s.q.toString()} r <b>{s.r}</b></span>
              <span className="b62-char">{ALPHABET[s.r]}</span>
            </motion.li>
          ))}
        </ol>
        <div className="b62-out">
          <span>Read remainders bottom-up</span>
          <motion.strong key={code} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            {code}
          </motion.strong>
          <code className="b62-url">https://short.example/{code}</code>
          <small>{code.length} character{code.length === 1 ? "" : "s"}. Seven characters cover 62⁷ ≈ 3.5 trillion IDs.</small>
        </div>
      </div>
    </WidgetFrame>
  );
}
