"use client";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Shot } from "@/components/site/Shot";

const YEARS: [year: number, name: string, text: string][] = [[1791, "1791", "A walled town and a fort"], [1843, "1843", "A cantonment rises in the east"], [1924, "1924", "Railways and planned suburbs"], [1955, "1955", "Town and cantonment become one"], [1985, "1985", "Factories and new layouts"], [2023, "Today", "Twelve lakh buildings in one circle"]];
/** The city growing, one model after another. It runs by itself until someone picks a year. */
export default function Through() {
  const ref = useRef<HTMLElement>(null), near = useInView(ref, { margin: "60% 0px", once: true }), here = useInView(ref, { margin: "-30% 0px" }), calm = useReducedMotion(), [at, set] = useState(0), [mine, setMine] = useState(false), seen = useRef(new Set<number>()); for (let i = 0; i <= at + 1; i++) seen.current.add(i); // one picture ahead, not all at once
  useEffect(() => { if (!here || mine || calm) return; const t = setTimeout(() => set((i) => (i + 1) % YEARS.length), at === YEARS.length - 1 ? 4200 : 2600); return () => clearTimeout(t); }, [here, mine, calm, at]);
  return (
    <section ref={ref} id="history" className="border-y border-line bg-panel"><div className="mx-auto grid max-w-[96rem] items-center gap-8 px-5 py-20 md:grid-cols-[minmax(0,1fr)_minmax(0,1.75fr)] md:gap-6 md:px-10 md:py-28">
      <div><h2 className="text-4xl font-bold leading-[1.02] md:text-6xl">Watch Bengaluru grow up</h2><p className="mt-5 max-w-md text-lg leading-relaxed text-muted">Eight models, from the walled town of 1791 to the city of today. The first four are rebuilt from old maps, street by street. The rest follow what satellites saw.</p>
        <div className="mt-8 flex items-end gap-4" aria-live="off"><span className="num w-[3.1em] font-display text-6xl font-extrabold leading-none text-accent md:text-7xl">{YEARS[at][1]}</span></div><p className="mt-2 min-h-[1.6em] font-display text-lg font-bold">{YEARS[at][2]}</p>
        <Link prefetch={false} href={`/history?year=${YEARS[at][0]}`} className="btn-primary mt-6 h-12 px-6 text-base">Go back in time<ArrowRight size={18} /></Link><p className="mt-3 text-sm text-muted">Free with an account. Houses on the old maps are filled in.</p></div>
      <div><div className="relative aspect-[16/10]">{near && YEARS.map(([y, n], i) => (i <= at + 1 || seen.current.has(i)) && <div key={y} aria-hidden={i !== at} className={`absolute inset-0 transition-[opacity,transform] duration-700 ease-out ${i === at ? "opacity-100" : i < at ? "scale-[1.06] opacity-0" : "scale-[.94] opacity-0"}`}><Shot name={`history-${y}`} alt={`3D model of Bengaluru, ${n}`} sizes="(max-width: 768px) 92vw, 60vw" className="object-contain" /></div>)}</div>
        <ol className="relative mx-auto mt-2 flex max-w-2xl justify-between"><span aria-hidden className="absolute left-5 right-5 top-[9px] h-0.5 bg-line"><span className="block h-full origin-left bg-accent transition-transform duration-700" style={{ transform: `scaleX(${at / (YEARS.length - 1)})` }} /></span>{YEARS.map(([y, n], i) => <li key={y} className="relative"><button type="button" aria-label={`Show ${n}`} aria-pressed={i === at} onClick={() => { setMine(true); set(i); }} className="group flex min-w-11 flex-col items-center gap-2"><span className={`h-5 w-5 rounded-full border-[3px] transition-colors ${i === at ? "border-accent bg-accent" : i < at ? "border-accent bg-panel" : "border-line bg-panel group-hover:border-ink/40"}`} /><span className={`num text-[13px] font-semibold ${i === at ? "text-ink" : "text-muted group-hover:text-ink"}`}>{n}</span></button></li>)}</ol></div>
    </div></section>
  );
}
