"use client";
import { useEffect, useRef, useState } from "react";
import { useCalm, useSeen } from "@/components/landing/seen";
import { Shot } from "./Shot";

const VIEWS = ["walk", "fly-hebbal", "kind-complex", "fly-metro", "kind-villas", "fly-silk", "kind-mall", "gate", "fly-ecity", "kind-techpark", "kind-hospital"], STAY = 3800; // milliseconds from one change to the next, with the fade of 1.4 s in it
/**
 * Pictures from the app that take turns. The new one fades in over the old one, which stays whole underneath, so nothing dims or shows through on the way.
 * The next one is fetched and unpacked while this one is looked at. People who ask for less motion see one picture.
 */
export default function Views({ className = "" }: { className?: string }) {
  const el = useRef<HTMLDivElement>(null), here = useSeen(el), calm = useCalm(), [{ at, was }, set] = useState({ at: 0, was: -1 }), [far, setFar] = useState(0), n = VIEWS.length, next = (at + 1) % n;
  useEffect(() => {
    if (!here || calm) return; let on = true; setFar((f) => Math.max(f, next));
    const t = setTimeout(async () => { for (let i = 0; on && i < 120; i++) { const im = [...(el.current?.querySelectorAll<HTMLImageElement>(`[data-view="${next}"] img`) ?? [])].find((x) => getComputedStyle(x).display !== "none"); if (im?.complete) { await im.decode().catch(() => {}); if (on) set({ at: next, was: at }); return; } await new Promise((r) => setTimeout(r, 250)); } }, STAY);
    return () => { on = false; clearTimeout(t); };
  }, [here, calm, at, next]);
  return (
    <div ref={el} role="img" aria-label="Views of Bengaluru in the 3D model" className={`relative isolate overflow-hidden ${className}`}>
      {/* the next one is all but invisible rather than hidden, so the graphics card has it ready */}
      {VIEWS.slice(0, far + 1).map((s, i) => <div key={s} data-view={i} style={{ zIndex: i === at ? 2 : i === was ? 1 : i === next ? 3 : 0, opacity: i === at || i === was ? 1 : i === next ? 0.004 : 0 }} className={`absolute inset-0 will-change-[opacity] ${i === at && was >= 0 ? "transition-opacity duration-[1400ms] ease-in-out" : ""}`}><div className={`absolute inset-0 will-change-transform ${i === at || i === was ? "animate-drift" : ""}`}><Shot name={s} alt="" sizes="max(55vw, 160vh)" className="object-cover" /></div></div>)}
    </div>
  );
}
