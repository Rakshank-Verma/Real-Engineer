import { useEffect, useRef } from "react";

// Calls `onTick` every `ms` while `running`, but only while the element in `ref`
// is on screen, so off-screen simulations don't burn CPU.
export default function useTicker(onTick, ms, running) {
  const ref = useRef(null);
  const visible = useRef(true);
  const tick = useRef(onTick);
  tick.current = onTick;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const ob = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
    });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      if (visible.current) tick.current();
    }, ms);
    return () => clearInterval(id);
  }, [running, ms]);

  return ref;
}
