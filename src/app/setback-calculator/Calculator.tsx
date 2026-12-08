"use client";
import Link from "next/link";
import { useState } from "react";
import { Row, Slider } from "@/components/ui/bits";
import { heightLimit, setbacks } from "@/lib/geo/rules";

const FT = 0.3048, SIZES = [[20, 30], [30, 40], [30, 50], [40, 60], [50, 80]] as const, m2 = (v: number) => `${v.toFixed(2)} m`;
export default function Calculator() {
  const [w, setW] = useState(30), [d, setD] = useState(40), [road, setRoad] = useState(9), W = w * FT, D = d * FT, A = W * D, s = setbacks(A, W, D), h = heightLimit(A, road), bw = Math.max(0, W - s.left - s.right), bd = Math.max(0, D - s.front - s.rear), k = 220 / Math.max(W, D), X = (260 - W * k) / 2, Y = (250 - D * k) / 2;
  return (
    <div className="mt-8 grid gap-8 rounded-sheet border border-line bg-panel p-5 md:grid-cols-2 md:p-8"><div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common plot sizes">{SIZES.map(([a, b]) => <button key={a + b} type="button" aria-pressed={w === a && d === b} onClick={() => { setW(a); setD(b); }} className={`h-9 rounded-md border px-3 text-sm font-medium ${w === a && d === b ? "border-ink bg-ink text-bg" : "border-line text-muted hover:text-ink"}`}>{a} × {b} ft</button>)}</div>
      <div className="mt-5 space-y-4"><Slider label="Width along the road" min={15} max={300} value={w} onChange={setW} show={`${w} ft · ${W.toFixed(1)} m`} /><Slider label="Depth away from the road" min={20} max={300} value={d} onChange={setD} show={`${d} ft · ${D.toFixed(1)} m`} /><Slider label="Road width" min={3} max={40} step={0.5} value={road} onChange={setRoad} show={`${road} m`} /></div>
      <dl className="mt-6"><Row k="Plot area" v={`${Math.round(A).toLocaleString("en-IN")} m² · ${(w * d).toLocaleString("en-IN")} sq ft`} /><Row k="Front setback" v={m2(s.front)} /><Row k="Rear setback" v={m2(s.rear)} /><Row k="Side setbacks" v={s.right ? `${m2(s.left)} each side` : `${m2(s.left)}, one side only`} /><Row k="Room left to build" v={`${bw.toFixed(1)} × ${bd.toFixed(1)} m`} /><Row k="Share of the plot" v={`${Math.round(((bw * bd) / A) * 100)}%`} /><Row k="Height limit" v={h ? `${h.m} m` : "None in this rule"} /></dl><p className="mt-3 text-sm leading-relaxed text-muted">{s.note}.{h && ` ${h.why}.`}</p></div>
      <div className="flex flex-col"><svg viewBox="0 0 260 290" className="mx-auto w-full max-w-sm flex-1" role="img" aria-label={`Plan of a ${w} by ${d} foot plot with ${s.front.toFixed(2)} m in front, ${s.rear.toFixed(2)} m behind and ${bw.toFixed(1)} by ${bd.toFixed(1)} m left to build on.`}><rect x={X} y={Y} width={W * k} height={D * k} fill="rgb(var(--leaf) / .18)" stroke="rgb(var(--leaf))" /><rect x={X + s.left * k} y={Y + s.rear * k} width={bw * k} height={bd * k} fill="rgb(var(--accent) / .22)" stroke="rgb(var(--accent))" /><text x="130" y={Y + s.rear * k + (bd * k) / 2 + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="rgb(var(--ink))">Room to build</text><rect x="0" y={Y + D * k + 8} width="260" height="18" fill="rgb(var(--line))" /><text x="130" y={Y + D * k + 21} textAnchor="middle" fontSize="11" fill="rgb(var(--ink))">Road</text></svg><Link href="/studio" className="btn-primary mt-4 w-full">Try it on real ground in 3D</Link></div></div>
  );
}
