"use client";
import { useEffect, useState, type RefObject } from "react";

/** Whether an element is on screen. The browser watches for it, so nothing runs while someone scrolls. */
export function useSeen(ref: RefObject<Element | null>, margin = "0px", once = false) {
  const [on, set] = useState(false);
  useEffect(() => { const n = ref.current; if (!n) return; const io = new IntersectionObserver(([e]) => { set(e.isIntersecting); if (once && e.isIntersecting) io.disconnect(); }, { rootMargin: margin }); io.observe(n); return () => io.disconnect(); }, [ref, margin, once]);
  return on;
}
/** People who ask their device for less motion. */
export function useCalm() { const [on, set] = useState(false); useEffect(() => { const m = matchMedia("(prefers-reduced-motion: reduce)"), f = () => set(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []); return on; }
