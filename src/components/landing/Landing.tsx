"use client";
import Lenis from "lenis";
import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Typed } from "@/components/landing/Typed";
import { Footer } from "@/components/site/Frame";
import { Picture, Shot } from "@/components/site/Shot";
import { Logo } from "@/components/ui/bits";
import { Brand } from "@/components/ui/brands";
import { ThemeToggle } from "@/components/ui/theme";
import { REPO } from "@/lib/site-info";
import { LAYER_LABEL, LAYERS, type LayerKey } from "@/lib/three/layers";

export interface Meta { built: string; overture: string; counts: Record<string, number>; heights: { median_abs_error_m: number; checked_against: number; by_source: Record<string, number> } }
const nf = (n: number) => n.toLocaleString("en-IN");

const NAV = [["The model", "#model"], ["Sun", "#sun"], ["Water", "#water"], ["Build", "#build"], ["Traffic", "#traffic"], ["Data", "#data"]] as const;
function Nav({ signedIn }: { signedIn: boolean }) {
  const { scrollY } = useScroll(), [hide, setHide] = useState(false), [solid, setSolid] = useState(false), [open, setOpen] = useState(false), [at, setAt] = useState("");
  useMotionValueEvent(scrollY, "change", (y) => { setHide(y > 400 && y > (scrollY.getPrevious() ?? 0) && !open); setSolid(y > 40); });
  useEffect(() => { const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setAt("#" + e.target.id)), { rootMargin: "-45% 0px -50% 0px" }); NAV.forEach(([, h]) => { const n = document.querySelector(h); if (n) io.observe(n); }); return () => io.disconnect(); }, []);
  return (
    <motion.header animate={{ y: hide ? -90 : 0 }} transition={{ duration: 0.28, ease: [0.3, 0, 0.2, 1] }} className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-6">
      <div className={`mx-auto flex h-14 max-w-7xl items-center justify-between rounded-sheet border px-3 transition-[background-color,border-color,box-shadow] duration-300 md:px-4 ${solid || open ? "border-line bg-panel shadow-sheet" : "border-transparent"}`}>
        <Link href="/" aria-label="Naksha 3D home"><Logo /></Link>
        <nav aria-label="Page sections" className="hidden items-center lg:flex">{NAV.map(([t, h]) => <a key={h} href={h} className="relative px-3.5 py-2 text-sm font-medium text-muted transition-colors hover:text-ink">{t}{at === h && <motion.span layoutId="nav" className="absolute inset-x-3.5 bottom-0.5 h-0.5 bg-accent" />}</a>)}</nav>
        <div className="flex items-center gap-1"><ThemeToggle />{!signedIn && <a href={REPO} target="_blank" rel="noreferrer" aria-label="Star Naksha 3D on GitHub" className="btn-line mr-1 hidden whitespace-nowrap sm:inline-flex"><Brand id="github" size={16} />Star<span className="hidden xl:inline">on GitHub</span></a>}<Link href={signedIn ? "/studio" : "/login"} className="btn-quiet hidden sm:inline-flex">{signedIn ? "Your projects" : "Sign in"}</Link><Link href="/studio" className="btn-primary hidden sm:inline-flex">Open the map</Link><button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu" className="grid h-10 w-10 place-items-center lg:hidden">{open ? <X size={20} /> : <Menu size={20} />}</button></div>
      </div>
      <AnimatePresence>{open && <motion.nav initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="sheet mt-2 p-2 lg:hidden">{NAV.map(([t, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 font-medium">{t}</a>)}{!signedIn && <a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-md px-3 py-3 font-medium"><Brand id="github" size={17} />Star on GitHub</a>}<Link href="/login" className="block rounded-md px-3 py-3 font-medium">{signedIn ? "Your projects" : "Sign in"}</Link><Link href="/studio" className="btn-primary mt-1 w-full">Open the map</Link></motion.nav>}</AnimatePresence>
    </motion.header>
  );
}

const LIFT = 74; // per cent of one plate's height between plates when fully open
function usePlate(i: number, p: MotionValue<number>) {
  const n = LAYERS.length, d = ((n - 1 - i) / (n - 1)) * 0.18, t = useTransform(p, [0.16 + d, 0.62 + d], [0, 1]);
  return { y: useTransform(t, (v) => `${(-(i - (n - 1) / 2) * v * LIFT) / 6}%`), o: useTransform(t, [0.5, 1], [0, 1]) };
}
function Plate({ k, i, p }: { k: LayerKey; i: number; p: MotionValue<number> }) {
  return <motion.div style={{ y: usePlate(i, p).y, zIndex: i }} className="absolute inset-0 will-change-transform"><Shot name={`layers/${k}`} alt="" sizes="(max-width: 768px) 70vw, 66vw" className="object-contain" /></motion.div>;
}
/** Names sit above every plate, so no layer hides another's label. */
function PlateName({ k, i, p }: { k: LayerKey; i: number; p: MotionValue<number> }) {
  const { y, o } = usePlate(i, p);
  return <motion.div style={{ y, opacity: o }} className="pointer-events-none absolute inset-0 z-20 hidden md:block"><span className="absolute left-[95%] top-[54%] flex items-center gap-3 whitespace-nowrap font-display text-xl font-semibold"><span className="h-px w-12 bg-ink/50" />{LAYER_LABEL[k]}</span></motion.div>;
}
const BY = ["layer by layer.", "street by street.", "lake by lake.", "shadow by shadow.", "station by station.", "signal by signal.", "plot by plot."] as const;
function Hero({ meta, signedIn }: { meta: Meta | null; signedIn: boolean }) {
  const ref = useRef<HTMLElement>(null), calm = useReducedMotion(), { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] }), text = useTransform(p, [0.05, 0.2], [1, 0]), up = useTransform(p, [0.05, 0.2], [0, -50]), scale = useTransform(p, [0, 0.25, 0.8], [1, 0.86, 0.7]), go = useTransform(p, [0.02, 0.25], [0, 1]), x = useTransform(go, (v) => `calc(var(--slide) * ${v})`), y = useTransform(go, (v) => `calc(var(--rise) * ${v})`), late = useTransform(p, [0.66, 0.78], [0, 1]), whole = useTransform(p, [0.15, 0.24], [1, 0]), click = useTransform(p, (v) => (v > 0.12 ? "none" : "auto")), [layers, setLayers] = useState(false);
  // The whole model comes first. Its seven separate layers are fetched once the page is at rest, or as soon as someone scrolls.
  useEffect(() => { const go = () => setLayers(true); let t: ReturnType<typeof setTimeout> | undefined; const rest = () => { t = setTimeout(go, 1800); }; if (document.readyState === "complete") rest(); else addEventListener("load", rest, { once: true }); addEventListener("scroll", go, { once: true, passive: true }); return () => { clearTimeout(t); removeEventListener("load", rest); removeEventListener("scroll", go); }; }, []);
  return (
    <section ref={ref} id="model" className={calm ? "" : "h-[320vh]"}>
      <div className={`${calm ? "relative min-h-dvh" : "sticky top-0 h-dvh"} overflow-hidden`}>
        <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(rgb(var(--line)/.6)_1px,transparent_1px),linear-gradient(90deg,rgb(var(--line)/.6)_1px,transparent_1px)] [background-size:80px_80px] [mask-image:radial-gradient(circle_at_65%_55%,#000,transparent_70%)]" aria-hidden />
        <div className="absolute left-1/2 top-[--mid] aspect-[16/10] w-[150vw] -translate-x-1/2 -translate-y-1/2 [--mid:max(68dvh,31rem+36vw)] [--rise:calc(52dvh-var(--mid))] [--slide:0%] md:left-[72%] md:w-[66vw] md:[--mid:48dvh] md:[--slide:-18%] md:max-w-[1250px]"><motion.div style={calm ? undefined : { scale, x, y }} className="h-full w-full">{layers && LAYERS.map((k, i) => <Plate key={k} k={k} i={i} p={p} />)}{LAYERS.map((k, i) => <PlateName key={k} k={k} i={i} p={p} />)}<motion.div style={calm ? undefined : { opacity: whole }} className="absolute inset-0 z-10"><Shot name="layers/all" alt="Halasuru, Bengaluru, as a round 3D model with its lake, metro line and trees" priority sizes="(max-width: 768px) 70vw, 66vw" className="object-contain" /></motion.div></motion.div></div>
        <motion.div style={calm ? undefined : { opacity: text, y: up, pointerEvents: click }} className="relative mx-auto flex h-full max-w-7xl flex-col px-5 pt-28 md:justify-center md:px-10 md:pt-0">
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.2, 0, 0, 1] }} aria-label="Bengaluru in 3D, layer by layer." className="text-[min(11vw,2.7rem)] md:text-[clamp(2.7rem,6.4vw,5.6rem)] font-extrabold leading-[0.93]"><span className="block md:max-w-[5.6em]">Bengaluru <br className="hidden md:block" />in 3D,</span> <Typed words={BY} className="mt-[0.18em] text-[0.6em] leading-[1.15] text-accent md:text-[0.52em]" /></motion.h1>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.12 }} className="mt-4 space-y-3 leading-relaxed text-muted md:mt-5 md:max-w-[min(27rem,34vw)] md:space-y-4 md:text-lg">
            <p>{meta ? `${nf(meta.counts.buildings)} buildings` : "Every mapped building"}, with the streets, lakes, metro and trees around them, in one 3D map of Bengaluru (Bangalore) you can walk through and plan on.</p>
            <p>Lift any place into 29 layers, follow the sun through the day, see where rain collects, and try a new building on open ground.</p>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 md:mt-8 md:max-w-[34vw]"><Link href="/studio" className="btn-primary h-12 px-6 text-base">Open the map<ArrowRight size={18} /></Link>{!signedIn && <span className="text-sm text-muted">Free with an account</span>}</motion.div>
        </motion.div>
        {!calm && <motion.p style={{ opacity: late }} className="absolute bottom-8 left-5 max-w-xs font-display text-xl font-bold leading-snug md:bottom-14 md:left-[max(2.5rem,50vw-37.5rem)] md:text-3xl">In the app, any place lifts into a tower of 29 layers, from the drains below to the sun above.</motion.p>}
      </div>
    </section>
  );
}
const Reveal = ({ children, className = "" }: { children: ReactNode; className?: string }) => { const r = useRef<HTMLDivElement>(null), on = useInView(r, { once: true, margin: "-12% 0px" }); return <motion.div ref={r} initial={{ opacity: 0, y: 28 }} animate={on ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.65, ease: [0.2, 0, 0, 1] }} className={className}>{children}</motion.div>; };

function Walk() {
  const ref = useRef<HTMLElement>(null), calm = useReducedMotion(), { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] }), clip = useTransform(p, [0.08, 0.42], [14, 0]), path = useTransform(clip, (v) => `inset(${v}% ${v * 0.9}% ${v}% ${v * 0.9}% round ${v}px)`), y = useTransform(p, [0, 1], ["-7%", "7%"]);
  return <section ref={ref} className="relative h-[86vh] md:h-[115vh]"><motion.div style={calm ? undefined : { clipPath: path }} className="absolute inset-0 overflow-hidden"><motion.div style={calm ? undefined : { y }} className="absolute inset-x-0 -inset-y-[8%]"><Shot name="walk" alt="Standing on a street in the 3D model, with trees, buildings and their shadows" className="object-cover" /></motion.div></motion.div><Reveal className="absolute bottom-[12%] left-5 max-w-sm md:left-10"><div className="sheet p-6"><h2 className="text-3xl font-bold leading-tight">Walk down any street</h2><p className="mt-2 leading-relaxed text-muted">Drop to eye level and move with the keyboard. You cannot walk through walls.</p></div></Reveal></section>;
}
const HOURS = [["07", "7 am"], ["10", "10 am"], ["13", "1 pm"], ["16", "4 pm"], ["17", "5:30 pm"]] as const;
function SunDemo() {
  const [i, set] = useState(3);
  return (
    <section id="sun" className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-24 md:grid-cols-[1fr_1.7fr] md:px-10 md:py-36"><Reveal><h2 className="text-4xl font-bold leading-[1.02] md:text-5xl">See where the shade falls</h2><p className="mt-4 max-w-sm text-lg leading-relaxed text-muted">Set any date and hour. The sun moves along its true path over Bengaluru, and every building and tree casts its shadow.</p>
      <label className="mt-8 block max-w-sm"><span className="flex justify-between text-sm font-semibold"><span>21 December</span><span className="num">{HOURS[i][1]}</span></span><input type="range" min={0} max={HOURS.length - 1} value={i} onChange={(e) => set(+e.target.value)} aria-valuetext={HOURS[i][1]} aria-label="Hour of the day" style={{ "--v": `${(i / (HOURS.length - 1)) * 100}%` } as React.CSSProperties} /></label></Reveal>
      <Reveal><div className="relative aspect-[16/10]">{HOURS.map(([h, l], k) => <div key={h} className={`absolute inset-0 transition-opacity duration-500 ${k === i ? "" : "opacity-0"}`} aria-hidden={k !== i}><Picture src={`sun-${h}`} large={1600} alt={`The same neighbourhood at ${l}`} sizes="(max-width: 768px) 90vw, 60vw" className="rounded-sheet object-cover" /></div>)}</div></Reveal></section>
  );
}
function Water({ meta }: { meta: Meta | null }) {
  return (
    <section id="water" className="relative overflow-hidden bg-[#10201a] text-[#e6efe8]"><div className="mx-auto grid max-w-7xl gap-10 px-5 py-24 md:grid-cols-12 md:px-10 md:py-32">
      <Reveal className="md:col-span-5"><h2 className="text-4xl font-bold leading-[1.02] md:text-6xl">Find where water will collect</h2><p className="mt-5 max-w-md text-lg leading-relaxed opacity-75">Slide the rainfall up and watch the low ground fill in. The map reads hollows, drains, paving and {meta ? `${meta.counts.lakes_lost} lost lakes` : "lost lakes"} that streets now cover.</p><p className="mt-4 max-w-md leading-relaxed opacity-75">A second map shows buildings standing on lakes and drain buffers. Both rank places against each other. Neither predicts a flood.</p><Link href="/studio" className="mt-8 inline-flex items-center gap-2 font-semibold underline decoration-2 underline-offset-8">Check your ward<ArrowRight size={17} /></Link></Reveal>
      <Reveal className="md:col-span-7 md:-mr-40"><div className="relative aspect-[16/10]"><Shot name="water" alt="Waterlogging map of central Bengaluru with drains and wards" sizes="(max-width: 768px) 100vw, 65vw" className="rounded-sheet object-cover" /></div></Reveal></div></section>
  );
}
function Build() {
  return (
    <section id="build" className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36"><div className="grid gap-10 md:grid-cols-12"><Reveal className="order-2 md:order-1 md:col-span-7 md:-ml-24"><div className="relative aspect-[16/10]"><Shot name="build" alt="A new building placed on open ground in the model, with its check results" sizes="(max-width: 768px) 100vw, 65vw" className="rounded-sheet object-cover shadow-sheet" /></div></Reveal>
      <Reveal className="order-1 self-center md:order-2 md:col-span-5 md:pl-6"><h2 className="text-4xl font-bold leading-[1.02] md:text-5xl">Only build where there is room</h2><p className="mt-4 text-lg leading-relaxed text-muted">Drag a plot over the ground. It turns red on anything that already stands: buildings, roads, lakes, drain buffers, parks, flyovers. It will not drop there.</p><p className="mt-4 text-lg leading-relaxed text-muted">On open ground you get setbacks from the January 2026 rules, height, floor area and the source of each limit.</p><p className="mt-5"><Link href="/setback-calculator" className="link font-semibold text-ink">Try the setback calculator</Link></p></Reveal></div>
      <div className="mt-20 grid items-center gap-10 md:grid-cols-12"><Reveal className="md:col-span-5"><h3 className="text-3xl font-bold leading-tight md:text-4xl">From a house to a tech park</h3><p className="mt-4 text-lg leading-relaxed text-muted">Start from fifteen kinds: houses, flats, villa colonies, offices, malls, schools, hospitals and more. Naksha 3D draws the blocks, the wall, the gate and the way to the main road, counts the parking the bye-laws ask for, and lets you look into the basement.</p><p className="mt-4 text-lg leading-relaxed text-muted">Take it with you as a CAD drawing, a to-scale plan or a 3D model.</p></Reveal><Reveal className="md:col-span-7 md:-mr-24"><div className="relative aspect-[16/10]"><Shot name="gate" alt="An L-shaped building seen from the street, with its boundary wall, open gate and driveway" sizes="(max-width: 768px) 90vw, 60vw" className="rounded-sheet object-cover shadow-sheet" /></div></Reveal></div></section>
  );
}
function Rush() {
  return (
    <section id="traffic" className="border-t border-line"><div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-24 md:grid-cols-12 md:px-10 md:py-32"><Reveal className="order-2 md:order-1 md:col-span-7 md:-ml-24"><div className="relative aspect-[16/10]"><Shot name="traffic" alt="Rush hour simulated around MG Road, with streets coloured by speed" sizes="(max-width: 768px) 90vw, 60vw" className="rounded-sheet object-cover shadow-sheet" /></div></Reveal>
      <Reveal className="order-1 self-center md:order-2 md:col-span-5 md:pl-6"><h2 className="text-4xl font-bold leading-[1.02] md:text-5xl">Fill the streets with rush hour</h2><p className="mt-4 text-lg leading-relaxed text-muted">Two-wheelers, cars, autos and buses queue at mapped signals and follow one-way streets. Headlights come on after dark, and the roads empty through the night.</p><p className="mt-4 leading-relaxed text-muted">It is a simulation, tuned to the speed TomTom measured across the city for each hour of 2025.</p></Reveal></div></section>
  );
}
const MORE = [["Ask in plain words", "The copilot is an agent inside the map. Tell it to find room for flats with a basement and it does. It only quotes figures it has looked up.", "/studio", "Open the map"], ["Compare metro station areas", "Buildings, trees, heat and floor space within 500 m of every Namma Metro station.", "/metro", "See the stations"], ["Check a plot\u2019s setbacks", "Front, rear and side setbacks under the January 2026 rules, with the room left to build.", "/setback-calculator", "Use the calculator"]] as const;
const More = () => <section className="mx-auto max-w-7xl px-5 pb-24 md:px-10 md:pb-32"><Reveal className="grid gap-px overflow-hidden rounded-sheet border border-line bg-line md:grid-cols-3">{MORE.map(([t, d, h, l]) => <div key={t} className="flex flex-col bg-panel p-7"><h2 className="text-2xl font-bold leading-tight">{t}</h2><p className="mt-3 flex-1 leading-relaxed text-muted">{d}</p><Link href={h} className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold">{l}<ArrowRight size={17} /></Link></div>)}</Reveal></section>;
function Data({ meta }: { meta: Meta | null }) {
  const c = meta?.counts, rows: [string, string, string][] = [
    ["Building shapes", c ? nf(c.buildings) : "", "OpenStreetMap, Google and Microsoft, joined by Overture Maps"], ["Building heights", meta ? `±${meta.heights.median_abs_error_m} m typical` : "", "Google Open Buildings satellite estimates, 2023. Mapped heights where they exist."], ["Trees", c ? nf(c.trees) : "", "Detected from Meta and WRI 1 m canopy height"], ["Metro and flyovers", c ? `${c.stations} stations` : "", "OpenStreetMap. Routes are mapped, deck heights are modelled."], ["Drains, lakes, wards", c ? `${nf(c.drains)} drains, ${c.wards} wards` : "", "MOD Foundation, from city records"], ["Ground", "", "Copernicus 30 m terrain, with buildings removed"], ["Ground heat and greenery", "2026", "Landsat 8 and 9, and Sentinel-2"], ["People", "2025", "Rough estimate: the region\u2019s total, from GHS-POP, shared over homes"], ["Weather and air", "Live", "Open-Meteo, and ERA5 for the climate record"]];
  return (
    <section id="data" className="border-t border-line bg-panel"><div className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-32"><Reveal className="grid gap-6 md:grid-cols-12"><h2 className="text-4xl font-bold leading-[1.02] md:col-span-6 md:text-5xl">Where every number comes from</h2><p className="self-end text-lg leading-relaxed text-muted md:col-span-5 md:col-start-8">Open data, with its limits stated. Where nothing is known, the map says so.</p></Reveal>
      <Reveal className="mt-12"><table className="w-full text-left"><thead className="sr-only"><tr><th>Layer</th><th>Amount</th><th>Source</th></tr></thead><tbody>{rows.map(([a, b, d]) => <tr key={a} className="grid border-t border-line py-4 md:grid-cols-12 md:gap-6"><th scope="row" className="font-display text-lg font-bold md:col-span-3">{a}</th><td className="num font-medium text-accent md:col-span-3">{b}</td><td className="text-muted md:col-span-6">{d}</td></tr>)}</tbody></table>
        <p className="mt-6 max-w-2xl border-t border-line pt-6 leading-relaxed text-muted">Naksha 3D is for early design and study. It does not check ownership or zoning, and nothing here is a government record. Verify land on Bhoomi and Kaveri before you act.</p></Reveal></div></section>
  );
}
export default function Landing({ meta, signedIn }: { meta: Meta | null; signedIn: boolean }) {
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const l = new Lenis({ autoRaf: true, lerp: 0.11, anchors: { offset: 0 } }); return () => l.destroy(); }, []);
  return (
    <><a href="#model" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-panel focus:p-3">Skip to content</a><Nav signedIn={signedIn} />
      <main className="overflow-x-clip"><Hero meta={meta} signedIn={signedIn} /><Walk /><SunDemo /><Water meta={meta} /><Build /><Rush /><More /><Data meta={meta} />
        <section className="relative overflow-hidden"><div className="absolute inset-0"><Shot name="city" alt="" className="object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/80 to-bg/10" /></div><Reveal className="relative mx-auto max-w-7xl px-5 py-32 md:px-10 md:py-48"><h2 className="max-w-2xl text-5xl font-extrabold leading-[0.95] md:text-7xl">Find your street.</h2><p className="mt-5 max-w-sm text-lg text-muted">It runs in your browser. All you need is a free account.</p><Link href="/studio" className="btn-primary mt-8 h-12 px-6 text-base">Open the map<ArrowRight size={18} /></Link></Reveal></section></main>
      <Footer built={meta?.built} /></>
  );
}
