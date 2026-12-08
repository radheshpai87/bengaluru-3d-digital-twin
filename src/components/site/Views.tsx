"use client";
import { useEffect, useRef, useState } from "react";
import { useCalm, useSeen } from "@/components/landing/seen";
import { Shot } from "./Shot";

const VIEWS = ["walk", "fly-hebbal", "kind-complex", "fly-metro", "kind-villas", "fly-silk", "kind-mall", "gate", "fly-ecity", "kind-techpark", "kind-hospital"], STAY = 2800; // milliseconds
/** Pictures from the app that take turns. The next one is fetched while this one is looked at, and only comes once it is whole. People who ask for less motion see one picture. */
export default function Views({ className = "" }: { className?: string }) {
  const el = useRef<HTMLDivElement>(null), here = useSeen(el), calm = useCalm(), [at, set] = useState(0), [far, setFar] = useState(0), n = VIEWS.length;
  useEffect(() => {
    if (!here || calm) return; const next = (at + 1) % n; setFar((f) => Math.max(f, next)); let t: ReturnType<typeof setTimeout>;
    const go = () => { const i = [...(el.current?.querySelectorAll<HTMLImageElement>(`[data-view="${next}"] img`) ?? [])].find((x) => getComputedStyle(x).display !== "none"); if (i?.complete) set(next); else t = setTimeout(go, 250); };
    t = setTimeout(go, STAY); return () => clearTimeout(t);
  }, [here, calm, at, n]);
  return <div ref={el} role="img" aria-label="Views of Bengaluru in the 3D model" className={`relative overflow-hidden ${className}`}>{VIEWS.slice(0, far + 1).map((s, i) => <div key={s} data-view={i} className={`absolute inset-0 transition-opacity duration-700 will-change-[opacity] ${i === at ? "" : "opacity-0"}`}><Shot name={s} alt="" sizes="max(55vw, 160vh)" className="object-cover" /></div>)}</div>;
}
