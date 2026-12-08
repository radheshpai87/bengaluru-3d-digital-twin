"use client";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Shot } from "@/components/site/Shot";

const PLACES = [
  { shot: "fly-hebbal", name: "Hebbal flyover", text: "Loops and ramps beside the lake, each on its own pillars, with the new metro viaduct going up behind.", alt: "Hebbal flyover in the 3D model, with its loops, the lake and traffic", to: "lon=77.5915&lat=13.0440&r=480&name=Hebbal" },
  { shot: "fly-silk", name: "Silk Board", text: "The street, the flyover, the ramps that cross it and the Yellow Line on top. Turn it round to see what passes under what.", alt: "Silk Board junction in the 3D model, with roads on several levels and the Yellow Line above them", to: "lon=77.6227&lat=12.9172&r=420&name=Silk%20Board" },
  { shot: "fly-ecity", name: "Electronic City", text: "The loop over Hosur Road, the link road beside the lake, and the expressway coming down between them, with the Yellow Line above.", alt: "Electronic City in the 3D model, with the loop over Hosur Road, the expressway ramp and the metro viaduct", to: "lon=77.6729&lat=12.8449&r=600&name=Electronic%20City" },
  { shot: "fly-metro", name: "Purple Line, MG Road", text: "Track, side walls and pillars along the whole line. Walk below it, or plan a building next to it.", alt: "The Purple Line on its viaduct above MG Road in the 3D model", to: "lon=77.6095&lat=12.9752&r=450&name=MG%20Road" },
];
/** Real places side by side. The chosen one opens up; the pictures keep their size and are only uncovered, so nothing stretches. */
export default function Flyovers({ stations }: { stations?: number }) {
  const [on, set] = useState(0);
  return (
    <section id="flyovers" className="mx-auto max-w-[96rem] px-5 py-24 md:px-10 md:py-32">
      <div className="grid gap-x-10 gap-y-4 md:grid-cols-12"><h2 className="text-4xl font-bold leading-[1.02] md:col-span-6 md:text-6xl">Flyovers and metro lines, in 3D</h2><div className="self-end md:col-span-5 md:col-start-8"><p className="text-lg leading-relaxed text-muted">Every mapped flyover and raised metro line in the city stands in the model, with its ramps, lanes and pillars{stations ? `, and ${stations} metro stations` : ""}. Tunnels are there too, below the ground.</p><p className="mt-2 text-sm leading-relaxed text-muted">Routes are mapped. Heights are worked out from how the roads cross.</p></div></div>
      <div className="mt-10 flex flex-col gap-4 md:mt-14 md:h-[min(72vh,40rem)] md:flex-row md:gap-3">
        {PLACES.map((p, i) => (
          <article key={p.shot} className={`group relative overflow-hidden rounded-sheet border border-line md:min-w-0 md:basis-0 md:transition-[flex-grow] md:duration-500 md:ease-[cubic-bezier(.3,0,.2,1)] ${on === i ? "md:grow-[5]" : "md:grow"}`}>
            <div className="relative aspect-[16/10] md:absolute md:inset-y-0 md:left-1/2 md:aspect-auto md:w-[max(66vw,64vh)] md:max-w-[62rem] md:-translate-x-1/2"><Shot name={p.shot} alt={p.alt} sizes="(max-width: 768px) 92vw, 66vw" className="object-cover" /></div>
            <button type="button" aria-pressed={on === i} aria-label={`Show ${p.name}`} onClick={() => set(i)} onMouseEnter={() => set(i)} className={`absolute inset-0 hidden md:block ${on === i ? "cursor-default" : "bg-bg/25 transition-colors hover:bg-bg/0"}`} />
            <p aria-hidden className={`pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-panel px-3 py-1.5 font-display text-sm font-bold transition-opacity duration-300 [writing-mode:vertical-rl] md:block ${on === i ? "opacity-0" : "opacity-100 delay-200"}`}>{p.name}</p>
            <div className={`bg-panel p-5 md:absolute md:bottom-5 md:left-5 md:w-[21rem] md:rounded-sheet md:border md:border-line md:shadow-sheet md:transition-opacity md:duration-300 ${on === i ? "md:delay-200" : "md:pointer-events-none md:invisible md:opacity-0"}`}><h3 className="text-xl font-bold">{p.name}</h3><p className="mt-1.5 text-[15px] leading-relaxed text-muted">{p.text}</p><Link prefetch={false} href={`/studio?${p.to}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">Open it in 3D<ArrowUpRight size={15} /></Link></div>
          </article>))}
      </div>
    </section>
  );
}
