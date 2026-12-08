"use client";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCalm, useSeen } from "@/components/landing/seen";
import { Shot } from "./Shot";

const VIEWS: [shot: string, text: string, alt: string][] = [
  ["walk", "A street in Bengaluru, at eye level, from open data.", "A Bengaluru street in the 3D model, seen at eye level"],
  ["fly-hebbal", "Hebbal flyover, with every loop and ramp beside the lake.", "Hebbal flyover in the 3D model, with its loops and the lake"],
  ["kind-complex", "Four towers around a garden, tried out on open ground.", "Four apartment towers around a garden in the 3D model"],
  ["fly-metro", "The Purple Line above MG Road, on its own pillars.", "The Purple Line on its viaduct above MG Road in the 3D model"],
  ["fly-silk", "Silk Board, where roads and metro cross on several levels.", "Silk Board junction in the 3D model, with roads on several levels"],
  ["kind-villas", "A colony of villas, planned in a few clicks.", "Villas in rows on a walled plot in the 3D model"],
];
/** Pictures from the app that take turns. They wait while the pointer is on them, and only move by hand for people who ask for less motion. */
export default function Views({ className = "" }: { className?: string }) {
  const el = useRef<HTMLDivElement>(null), here = useSeen(el), calm = useCalm(), [at, set] = useState(0), [far, setFar] = useState(0), [hover, setHover] = useState(false), [stop, setStop] = useState(false), n = VIEWS.length, runs = here && !hover && !stop && !calm;
  useEffect(() => { if (!runs) return; const t = setTimeout(() => set((i) => (i + 1) % n), 5500); return () => clearTimeout(t); }, [runs, at, n]);
  useEffect(() => { const t = setTimeout(() => setFar((f) => Math.max(f, at + 1)), 1500); return () => clearTimeout(t); }, [at]); // the next picture is fetched while this one is looked at
  return (
    <div ref={el} role="group" aria-label="Views from the app" onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)} className={`relative overflow-hidden ${className}`}>
      {VIEWS.map(([s, , alt], i) => (i <= far || i === at) && <div key={s} aria-hidden={i !== at} className={`absolute inset-0 transition-opacity duration-1000 will-change-[opacity] ${i === at ? "" : "opacity-0"}`}><Shot name={s} alt={alt} sizes="max(55vw, 160vh)" className="object-cover" /></div>)}
      <div className="absolute bottom-8 left-8 w-[23rem] max-w-[calc(100%-4rem)] rounded-sheet bg-panel px-5 py-4"><div className="grid">{VIEWS.map(([s, text], i) => <p key={s} aria-hidden={i !== at} className={`col-start-1 row-start-1 font-display text-xl font-bold leading-snug transition-opacity duration-500 ${i === at ? "delay-300" : "opacity-0"}`}>{text}</p>)}</div>
        <div className="-mb-1.5 -ml-1.5 mt-2 flex items-center">{VIEWS.map(([s], i) => <button key={s} type="button" aria-label={`View ${i + 1} of ${n}`} aria-current={i === at} onClick={() => set(i)} className="group grid h-8 place-items-center px-1.5"><span className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${i === at ? "w-6 bg-accent" : "w-1.5 bg-ink/25 group-hover:bg-ink/60"}`} /></button>)}{!calm && <button type="button" onClick={() => setStop(!stop)} aria-label={stop ? "Let the pictures change" : "Stop the pictures from changing"} className="ml-auto grid h-8 w-8 place-items-center rounded-md text-muted hover:text-ink">{stop ? <Play size={15} /> : <Pause size={15} />}</button>}</div></div>
    </div>
  );
}
