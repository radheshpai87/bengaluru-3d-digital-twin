"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCalm, useSeen } from "@/components/landing/seen";
import { Shot } from "@/components/site/Shot";

interface Step { shot: string; tab: string; title: string; text: string; alt: string; link?: [string, string] }
const STEPS: Step[] = [
  { shot: "build", tab: "Find room", title: "Only build where there is room", text: "Drag a plot over the ground. It turns red on anything that already stands: buildings, roads, lakes, drain buffers, parks, flyovers. It will not drop there.", alt: "A small block of flats placed on open ground in the model, with its plot and the way to the main road", link: ["Try the setback calculator", "/setback-calculator"] },
  { shot: "kind-complex", tab: "Apartments", title: "Apartment complexes", text: "Several towers around a garden. Set the floors, the blocks and the space between them, and see about how many homes fit.", alt: "Four apartment towers around a garden, with parking along one side" },
  { shot: "kind-villas", tab: "Villas", title: "Villa colonies", text: "Rows of houses on a private street, each with its own parking. Add a row or widen the street, and the plan redraws itself.", alt: "Thirty villas in rows on a walled plot" },
  { shot: "kind-mall", tab: "Shops", title: "Shops and malls", text: "Shopfronts at street level and wide floors above. The parking the bye-laws ask for is counted as you change the size.", alt: "A glass shopping complex with a courtyard, beside a road" },
  { shot: "kind-techpark", tab: "Offices", title: "Offices and tech parks", text: "One glass block, or a campus of them. Height, floor area and setbacks are checked against the January 2026 rules, with the source of each limit.", alt: "A tech park of four glass office blocks" },
  { shot: "kind-hospital", tab: "Public", title: "Hospitals, schools and more", text: "Fifteen kinds in all, with hotels, warehouses and car parks. Each one comes in nine shapes and four finishes.", alt: "A hospital with two wings, surrounded by trees" },
  { shot: "kind-basement", tab: "Parking", title: "Parking you can look into", text: "Add up to three basement floors and open the ground above them. The ramp, the lanes and every space are drawn to size.", alt: "The ground opened over a basement car park, with cars, lanes and a ramp" },
  { shot: "gate", tab: "The gate", title: "Then stand at the gate", text: "Naksha 3D draws the boundary wall, finds a good spot for the gate and traces the way to the main road. Take it with you as a CAD drawing, a to-scale plan or a 3D model.", alt: "The new building seen from the street, with its wall, open gate and driveway" },
];
const N = STEPS.length, TALL = 42; // TALL: per cent of the window to scroll for each picture
/** A picture that slides up over the ones before it. They stay behind, a little smaller, so you can see there are more. */
function Card({ s, d, i, show }: { s: Step; /** How many pictures came after this one. Below zero: not here yet. */ d: number; i: number; show: boolean }) {
  const k = Math.min(3, d);
  return <figure style={{ transform: d < 0 ? "translateY(16%)" : `translateY(${-k * 4.5}%) scale(${1 - 0.055 * k})`, opacity: d < 0 || d > 2 ? 0 : 1, zIndex: i }} className="absolute inset-0 origin-top overflow-hidden rounded-sheet border border-line bg-panel transition-[transform,opacity] duration-500 ease-[cubic-bezier(.2,0,.1,1)] will-change-[transform,opacity]">{show && <Shot name={s.shot} alt={s.alt} sizes="(max-width: 768px) 92vw, 58vw" className="object-cover" />}<div aria-hidden style={{ opacity: d > 0 ? 0.14 * Math.min(2, d) : 0 }} className="absolute inset-0 bg-black transition-opacity duration-500 will-change-[opacity]" /></figure>;
}
export default function Kinds() {
  const ref = useRef<HTMLElement>(null), calm = useCalm(), near = useSeen(ref, "250% 0px", true), [come, setCome] = useState(0), here = useSeen(ref), [on, set] = useState(0);
  useEffect(() => { if (!here || calm) return; const f = () => { const s = ref.current; if (s) set(Math.max(0, Math.min(N - 1, Math.floor((scrollY - s.offsetTop) / ((innerHeight * TALL) / 100))))); }; f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, [here, calm]);
  useEffect(() => { if (!near || come >= N) return; const t = setTimeout(() => setCome(come + 1), 90); return () => clearTimeout(t); }, [near, come]); // one picture after another, well before anyone gets here
  const go = (i: number) => { const s = ref.current; if (s) scrollTo({ top: s.offsetTop + ((i + 0.4) * innerHeight * TALL) / 100, behavior: "smooth" }); };
  if (calm) return <section id="build" className="mx-auto max-w-[96rem] space-y-16 px-5 py-24 md:px-10">{STEPS.map((s) => <div key={s.shot} className="grid items-center gap-8 md:grid-cols-[1.4fr_1fr]"><div className="relative aspect-[16/10] overflow-hidden rounded-sheet"><Shot name={s.shot} alt={s.alt} className="object-cover" /></div><div><h2 className="text-3xl font-bold">{s.title}</h2><p className="mt-3 text-lg leading-relaxed text-muted">{s.text}</p>{s.link && <p className="mt-4"><Link prefetch={false} href={s.link[1]} className="link font-semibold text-ink">{s.link[0]}</Link></p>}</div></div>)}</section>;
  return (
    <section ref={ref} id="build" style={{ height: `${100 + N * TALL}vh` }} className="relative">
      <div className="sticky top-0 flex h-dvh flex-col justify-center overflow-hidden py-16"><div className="mx-auto grid w-full max-w-[96rem] items-center gap-6 px-5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-14 md:px-10">
        <div className="relative mt-6 aspect-[16/10] max-h-[46dvh] w-full md:max-h-[74dvh]">{STEPS.map((s, i) => <Card key={s.shot} s={s} i={i} d={on - i} show={i < come || (near && i <= on + 1)} />)}</div>
        <div><div className="grid">{STEPS.map((s, i) => <div key={s.shot} className={`col-start-1 row-start-1 transition-opacity duration-300 will-change-[opacity] ${on === i ? "" : `pointer-events-none opacity-0`}`} inert={on !== i}><h2 className="text-[1.9rem] font-bold leading-[1.05] md:text-5xl">{s.title}</h2><p className="mt-3 leading-relaxed text-muted md:mt-5 md:text-lg">{s.text}</p>{s.link && <p className="mt-4 hidden md:block"><Link prefetch={false} href={s.link[1]} className="link font-semibold text-ink">{s.link[0]}</Link></p>}</div>)}</div>
          <ul className="mt-5 flex flex-wrap gap-1.5 md:mt-8" aria-label="What you can build">{STEPS.map((s, i) => <li key={s.shot}><button type="button" aria-current={on === i} onClick={() => go(i)} className={`h-8 rounded-md border px-2.5 text-[13px] font-medium transition-colors md:px-3 ${on === i ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-ink/40 hover:text-ink"}`}>{s.tab}</button></li>)}</ul></div></div></div>
    </section>
  );
}
