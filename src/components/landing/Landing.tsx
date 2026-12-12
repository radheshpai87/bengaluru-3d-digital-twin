"use client";
import { LanguagePick } from "@/components/ui/Language";
import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Flyovers from "@/components/landing/Flyovers";
import Kinds from "@/components/landing/Kinds";
import { useCalm, useSeen } from "@/components/landing/seen";
import Through from "@/components/landing/Through";
import { Typed } from "@/components/landing/Typed";
import { Footer } from "@/components/site/Frame";
import { HERO, Picture, Shot, unpack } from "@/components/site/Shot";
import { Logo } from "@/components/ui/bits";
import { Brand } from "@/components/ui/brands";
import { ThemeToggle, useTheme } from "@/components/ui/theme";
import { fetchStudio, whenIdle } from "@/components/studio/ahead";
import { REPO } from "@/lib/site-info";
import { LAYER_LABEL, LAYERS, type LayerKey } from "@/lib/three/layers";

export interface Meta { built: string; overture: string; counts: Record<string, number>; heights: { median_abs_error_m: number; checked_against: number; by_source: Record<string, number> } }
const nf = (n: number) => n.toLocaleString("en-IN");

const NAV = [["The model", "#model"], ["Flyovers", "#flyovers"], ["History", "#history"], ["Sun", "#sun"], ["Water", "#water"], ["Build", "#build"], ["Traffic", "#traffic"], ["Data", "#data"]] as const;
function Nav({ signedIn }: { signedIn: boolean }) {
  const [hide, setHide] = useState(false), [solid, setSolid] = useState(false), [open, setOpen] = useState(false), [at, setAt] = useState("");
  useEffect(() => { let last = scrollY; const f = () => { const y = scrollY; if (Math.abs(y - last) > 6) { setHide(y > 400 && y > last && !open); last = y; } setSolid(y > 40); }; f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, [open]);
  useEffect(() => { const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setAt("#" + e.target.id)), { rootMargin: "-45% 0px -50% 0px" }); NAV.forEach(([, h]) => { const n = document.querySelector(h); if (n) io.observe(n); }); return () => io.disconnect(); }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 px-3 pt-3 transition-transform duration-300 will-change-transform md:px-6 ${hide ? "-translate-y-24" : ""}`}>
      <div className="relative mx-auto flex h-14 max-w-[93.5rem] items-center justify-between px-3 md:px-4">{/* Drawn once and only faded: a soft shadow that changes is redrawn on every frame, and that held up the first scroll. */}<div aria-hidden className={`absolute inset-0 -z-10 rounded-sheet border border-line bg-panel shadow-[0_4px_14px_-6px_rgb(var(--shade)/.25)] transition-opacity duration-200 will-change-[opacity] ${solid || open ? "" : "opacity-0"}`} />
        <Link href="/" aria-label="Naksha 3D home" className="whitespace-nowrap"><Logo /></Link>
        <nav aria-label="Page sections" className="hidden items-center whitespace-nowrap lg:flex">{NAV.map(([t, h]) => <a key={h} href={h} className="relative px-2.5 py-2 text-sm xl:px-3.5 font-medium text-muted transition-colors hover:text-ink">{t}<span className={`absolute inset-x-2.5 bottom-0.5 h-0.5 origin-left bg-accent transition-transform duration-300 xl:inset-x-3.5 ${at === h ? "" : "scale-x-0"}`} /></a>)}</nav>
        <div className="flex items-center gap-1"><LanguagePick /><ThemeToggle /><a href={REPO} target="_blank" rel="noreferrer" aria-label="Star Naksha 3D on GitHub" className="btn-line mr-1 hidden whitespace-nowrap sm:inline-flex lg:max-xl:hidden"><Brand id="github" size={16} />Star<span className="-ml-1 hidden xl:inline">on GitHub</span></a><Link prefetch={false} href={signedIn ? "/studio" : "/login"} className="btn-quiet hidden whitespace-nowrap sm:inline-flex">{signedIn ? "Your projects" : "Sign in"}</Link><Link prefetch={false} href="/studio" className="btn-primary hidden whitespace-nowrap sm:inline-flex">Open the map</Link><button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu" className="grid h-10 w-10 place-items-center lg:hidden">{open ? <X size={20} /> : <Menu size={20} />}</button></div>
      </div>
      {open && <nav className="sheet mt-2 p-2 lg:hidden">{NAV.map(([t, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 font-medium">{t}</a>)}<a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-md px-3 py-3 font-medium"><Brand id="github" size={17} />Star on GitHub</a><Link prefetch={false} href="/login" className="block rounded-md px-3 py-3 font-medium">{signedIn ? "Your projects" : "Sign in"}</Link><Link prefetch={false} href="/studio" className="btn-primary mt-1 w-full">Open the map</Link></nav>}
    </header>
  );
}

const LIFT = 74, GLIDE = "transition-[transform,opacity] duration-1000 ease-[cubic-bezier(.3,0,.15,1)]"; // LIFT: per cent of one plate's height between plates when fully open
const lift = (i: number, up: boolean) => ({ transform: up ? `translateY(${(-(i - (LAYERS.length - 1) / 2) * LIFT) / 6}%)` : "none", transitionDelay: `${(up ? LAYERS.length - 1 - i : i) * 45}ms` });
const Plate = ({ k, i, up }: { k: LayerKey; i: number; up: boolean }) => <div style={{ ...lift(i, up), zIndex: i }} className={`absolute inset-0 will-change-transform ${GLIDE}`}><Shot name={`layers/${k}`} alt="" sizes="(max-width: 768px) 70vw, 66vw" className="object-contain" /></div>;
/** Names sit above every plate, so no layer hides another's label. */
const PlateName = ({ k, i, up }: { k: LayerKey; i: number; up: boolean }) => { const n = (LAYERS.length - 1) / 2; return <span style={{ top: `${54 - ((i - n) * LIFT) / 6}%`, transitionDelay: up ? `${450 + (LAYERS.length - 1 - i) * 45}ms` : "0ms" }} className={`pointer-events-none absolute left-[95%] z-20 hidden items-center gap-3 whitespace-nowrap font-display text-xl font-semibold transition-opacity duration-300 will-change-[opacity] md:flex ${up ? "" : "opacity-0"}`}><span className="h-px w-12 bg-ink/50" />{LAYER_LABEL[k]}</span>; };
const BY = ["layer by layer.", "street by street.", "lake by lake.", "shadow by shadow.", "station by station.", "signal by signal.", "plot by plot."] as const;
function Hero({ meta, signedIn }: { meta: Meta | null; signedIn: boolean }) {
  const first = useRef<HTMLDivElement>(null), calm = useCalm(), top = useSeen(first), stack = useRef<HTMLDivElement>(null), [begun, begin] = useState(false), [plates, setPlates] = useState(0), [ready, setReady] = useState(false), [wanted, want] = useState(false), theme = useTheme(), layers = plates === LAYERS.length, past = begun && !top && !calm, up = past && ready;
  // Scrolling only says "open" or "close". The movement itself is a CSS transition, which the graphics chip plays without the page's help.
  useEffect(() => { if (top) begin(true); }, [top]);
  // The whole model comes first. Its seven separate layers are fetched once the page is at rest, or as soon as someone scrolls.
  useEffect(() => { const go = () => want(true); let t: ReturnType<typeof setTimeout> | undefined; const rest = () => { t = setTimeout(go, 150); }; if (document.readyState === "complete") rest(); else addEventListener("load", rest, { once: true }); addEventListener("scroll", go, { once: true, passive: true }); return () => { clearTimeout(t); removeEventListener("load", rest); removeEventListener("scroll", go); }; }, []);
  // One plate at a time, each unpacked before it is shown. All seven at once would hold up the first scroll.
  useEffect(() => { if (!wanted) return; let on = true; void (async () => { for (let i = 0; i < LAYERS.length && on; i++) { await unpack(`layers/${LAYERS[i]}-${document.documentElement.dataset.theme === "dark" ? "dark" : "light"}`, HERO.sizes); if (!on) return; setPlates((n) => Math.max(n, i + 1)); await new Promise((r) => setTimeout(r, 40)); } })(); return () => { on = false; }; }, [wanted]);
  // The whole model only gives way to its layers once all seven are here, so nobody scrolls into a half-empty stack.
  useEffect(() => { if (!layers) return; let on = true; setReady(false); const seen = [...(stack.current?.querySelectorAll<HTMLImageElement>("img.shot") ?? [])].filter((i) => getComputedStyle(i).display !== "none"); void Promise.allSettled(seen.map((i) => (i.complete ? i.decode() : new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); })))).then(() => { if (on) setReady(true); }); return () => { on = false; }; }, [layers, theme]);
  return (
    <section id="model" className={`relative ${calm ? "" : "h-[190vh]"}`}><div ref={first} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[22vh]" />
      <div className={`${calm ? "relative min-h-dvh" : "sticky top-0 h-dvh"} overflow-hidden [--w:min(66vw,78rem)] [--cx:calc(50vw+min(50vw,48rem)-2.5rem-var(--w)*.369)]`}>
        <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(rgb(var(--line)/.6)_1px,transparent_1px),linear-gradient(90deg,rgb(var(--line)/.6)_1px,transparent_1px)] [background-size:80px_80px] " aria-hidden /><div className="absolute inset-0 [background:radial-gradient(circle_at_65%_55%,transparent,rgb(var(--bg))_70%)]" aria-hidden />
        <div className="pointer-events-none absolute left-1/2 top-[--mid] hidden aspect-[16/10] w-[170vw] -translate-x-1/2 -translate-y-1/2 [--mid:max(68dvh,31rem+36vw)] [background:radial-gradient(closest-side,rgb(92_160_136/.20),rgb(92_160_136/.07)_55%,transparent)] dark:block md:left-[--cx] md:w-[calc(var(--w)*1.3)] md:[--mid:50dvh]" aria-hidden />
        <div className="absolute left-1/2 top-[--mid] aspect-[16/10] w-[150vw] -translate-x-1/2 -translate-y-1/2 [--mid:max(68dvh,31rem+36vw)] [--rise:calc(52dvh-var(--mid))] [--slide:0%] md:left-[--cx] md:w-[--w] md:[--mid:48dvh] md:[--slide:calc(60vw-var(--cx))]"><div style={{ transform: past ? "translate(var(--slide),var(--rise)) scale(.72)" : "none" }} className={`group/hero h-full w-full will-change-transform ${GLIDE}`}><div aria-hidden className="waiting absolute left-[16%] top-[27%] h-[54%] w-[67%] rounded-[50%] bg-ink/[.06] group-has-[.whole_img[data-in]]/hero:hidden" /><div ref={stack}>{LAYERS.slice(0, plates).map((k, i) => <Plate key={k} k={k} i={i} up={up} />)}</div>{LAYERS.map((k, i) => <PlateName key={k} k={k} i={i} up={up} />)}<div className={`whole absolute inset-0 z-10 will-change-[opacity] transition-opacity duration-200 ${up ? "opacity-0" : "delay-1000"}`}><Shot name={HERO.name} alt="Halasuru, Bengaluru, as a round 3D model with its lake, metro line and trees" sizes={HERO.sizes} className="object-contain" /></div></div></div>
        <div inert={past} className={`transition-[opacity,transform] duration-500 will-change-[opacity,transform] ${past ? "pointer-events-none -translate-y-10 opacity-0" : ""} relative mx-auto flex h-full max-w-[96rem] flex-col px-5 pt-28 md:justify-center md:px-10 md:pt-0`}>
          <h1 aria-label="Bengaluru in 3D, layer by layer." className="text-[min(11vw,2.7rem)] md:text-[clamp(2.7rem,6.4vw,5.6rem)] font-extrabold leading-[0.93]"><span className="block md:max-w-[5.6em]">Bengaluru <br className="hidden md:block" />in 3D,</span> <Typed words={BY} className="mt-[0.18em] text-[0.6em] leading-[1.15] text-accent md:text-[0.52em]" /></h1>
          <div className="mt-4 space-y-3 leading-relaxed text-muted md:mt-5 md:max-w-[min(27rem,34vw)] md:space-y-4 md:text-lg">
            <p>{meta ? `${nf(meta.counts.buildings)} buildings` : "Every mapped building"}, with the streets, lakes, metro and trees around them, in one 3D map of Bengaluru (Bangalore) you can walk through and plan on.</p>
            <p>Lift any place into 29 layers, follow the sun through the day, see where rain collects, and try a new building on open ground.</p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 md:mt-8 md:max-w-[34vw]"><Link prefetch={false} href="/studio" className="btn-primary h-12 px-6 text-base">Open the map<ArrowRight size={18} /></Link>{!signedIn && <span className="text-sm text-muted">Free with an account</span>}</div>
        </div>
        {!calm && <p className={`transition-opacity duration-500 will-change-[opacity] ${up ? "opacity-100 delay-700" : "opacity-0"} absolute bottom-8 left-5 max-w-xs font-display text-xl font-bold leading-snug md:bottom-14 md:left-[max(2.5rem,50vw-45.5rem)] md:text-3xl`}>In the app, any place lifts into a tower of 29 layers, from the drains below to the sun above.</p>}
      </div>
    </section>
  );
}
const Reveal = ({ children, className = "" }: { children: ReactNode; className?: string }) => { const r = useRef<HTMLDivElement>(null), on = useSeen(r, "0px 0px -8% 0px", true); return <div ref={r} className={`transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none ${on ? "" : "translate-y-6 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100"} ${className}`}>{children}</div>; };

function Walk() {
  return <section className="relative h-[80vh] overflow-hidden md:h-[100vh]"><div className="absolute inset-0"><Shot name="walk" alt="Standing on a street in the 3D model, with trees, buildings and their shadows" className="object-cover" /></div><Reveal className="absolute bottom-[12%] left-5 max-w-sm md:left-10"><div className="sheet p-6"><h2 className="text-3xl font-bold leading-tight">Walk down any street</h2><p className="mt-2 leading-relaxed text-muted">Drop to eye level and move with the keyboard. You cannot walk through walls.</p></div></Reveal></section>;
}
const HOURS = [["07", "7 am"], ["10", "10 am"], ["13", "1 pm"], ["16", "4 pm"], ["17", "5:30 pm"]] as const;
function SunDemo() {
  const [i, set] = useState(3), ref = useRef<HTMLElement>(null), all = useSeen(ref, "-20% 0px", true); // the other hours come once the first is being looked at
  return (
    <section ref={ref} id="sun" className="mx-auto grid max-w-[96rem] items-center gap-10 px-5 py-24 md:grid-cols-[1fr_1.7fr] md:px-10 md:py-36"><Reveal><h2 className="text-4xl font-bold leading-[1.02] md:text-5xl">See where the shade falls</h2><p className="mt-4 max-w-sm text-lg leading-relaxed text-muted">Set any date and hour. The sun moves along its true path over Bengaluru, and every building and tree casts its shadow.</p>
      <label className="mt-8 block max-w-sm"><span className="flex justify-between text-sm font-semibold"><span>21 December</span><span className="num">{HOURS[i][1]}</span></span><input type="range" min={0} max={HOURS.length - 1} value={i} onChange={(e) => set(+e.target.value)} aria-valuetext={HOURS[i][1]} aria-label="Hour of the day" style={{ "--v": `${(i / (HOURS.length - 1)) * 100}%` } as React.CSSProperties} /></label></Reveal>
      <Reveal><div className="relative aspect-[16/10]">{HOURS.map(([h, l], k) => (k === i || all) && <div key={h} className={`absolute inset-0 transition-opacity duration-500 ${k === i ? "" : "opacity-0"}`} aria-hidden={k !== i}><Picture src={`sun-${h}`} large={1600} alt={`The same neighbourhood at ${l}`} sizes="(max-width: 768px) 90vw, 60vw" className="rounded-sheet object-cover" /></div>)}</div></Reveal></section>
  );
}
function Water({ meta }: { meta: Meta | null }) {
  return (
    <section id="water" className="relative overflow-hidden bg-[#10201a] text-[#e6efe8]"><div className="mx-auto grid max-w-[96rem] gap-10 px-5 py-24 md:grid-cols-12 md:px-10 md:py-32">
      <Reveal className="md:col-span-5"><h2 className="text-4xl font-bold leading-[1.02] md:text-6xl">Find where water will collect</h2><p className="mt-5 max-w-md text-lg leading-relaxed opacity-75">Slide the rainfall up and watch the low ground fill in. The map reads hollows, drains, paving and {meta ? `${meta.counts.lakes_lost} lost lakes` : "lost lakes"} that streets now cover.</p><p className="mt-4 max-w-md leading-relaxed opacity-75">A second map shows buildings standing on lakes and drain buffers. Both rank places against each other. Neither predicts a flood.</p><Link prefetch={false} href="/studio" className="mt-8 inline-flex items-center gap-2 font-semibold underline decoration-2 underline-offset-8">Check your ward<ArrowRight size={17} /></Link></Reveal>
      <Reveal className="md:col-span-7"><div className="relative aspect-[16/10]"><Shot name="water" alt="Waterlogging map of central Bengaluru with drains and wards" sizes="(max-width: 768px) 100vw, 65vw" className="rounded-sheet object-cover" /></div></Reveal></div></section>
  );
}
function Rush() {
  return (
    <section id="traffic" className="border-t border-line"><div className="mx-auto grid max-w-[96rem] items-center gap-10 px-5 py-24 md:grid-cols-12 md:px-10 md:py-32"><Reveal className="order-2 md:order-1 md:col-span-7"><div className="relative aspect-[16/10]"><Shot name="traffic" alt="Rush hour simulated around MG Road, with streets coloured by speed" sizes="(max-width: 768px) 90vw, 60vw" className="rounded-sheet object-cover shadow-sheet" /></div></Reveal>
      <Reveal className="order-1 self-center md:order-2 md:col-span-5 md:pl-6"><h2 className="text-4xl font-bold leading-[1.02] md:text-5xl">Fill the streets with rush hour</h2><p className="mt-4 text-lg leading-relaxed text-muted">Two-wheelers, cars, autos and buses queue at mapped signals and follow one-way streets. Headlights come on after dark, and the roads empty through the night.</p><p className="mt-4 leading-relaxed text-muted">It is a simulation, tuned to the speed TomTom measured across the city for each hour of 2025.</p></Reveal></div></section>
  );
}
const MORE = [["Ask in plain words", "The copilot is an agent inside the map. Tell it to find room for flats with a basement and it does. It only quotes figures it has looked up.", "/studio", "Open the map"], ["Compare metro station areas", "Buildings, trees, heat and floor space within 500 m of every Namma Metro station.", "/metro", "See the stations"], ["Check a plot\u2019s setbacks", "Front, rear and side setbacks under the January 2026 rules, with the room left to build.", "/setback-calculator", "Use the calculator"]] as const;
const More = () => <section className="mx-auto max-w-[96rem] px-5 pb-24 md:px-10 md:pb-32"><Reveal className="grid gap-px overflow-hidden rounded-sheet border border-line bg-line md:grid-cols-3">{MORE.map(([t, d, h, l]) => <div key={t} className="flex flex-col bg-panel p-7"><h2 className="text-2xl font-bold leading-tight">{t}</h2><p className="mt-3 flex-1 leading-relaxed text-muted">{d}</p><Link prefetch={false} href={h} className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold">{l}<ArrowRight size={17} /></Link></div>)}</Reveal></section>;
function Data({ meta }: { meta: Meta | null }) {
  const c = meta?.counts, rows: [string, string, string][] = [
    ["Building shapes", c ? nf(c.buildings) : "", "OpenStreetMap, Google and Microsoft, joined by Overture Maps"], ["Building heights", meta ? `±${meta.heights.median_abs_error_m} m typical` : "", "Google Open Buildings satellite estimates, 2023. Mapped heights where they exist."], ["Trees", c ? nf(c.trees) : "", "Detected from Meta and WRI 1 m canopy height"], ["Metro and flyovers", c ? `${c.stations} stations` : "", "OpenStreetMap. Routes are mapped, deck heights are modelled."], ["Drains, lakes, wards", c ? `${nf(c.drains)} drains, ${c.wards} wards` : "", "MOD Foundation, from city records"], ["Ground", "", "Copernicus 30 m terrain, with buildings removed"], ["Ground heat and greenery", "2026", "Landsat 8 and 9, and Sentinel-2"], ["People", "2025", "Rough estimate: the region\u2019s total, from GHS-POP, shared over homes"], ["Weather and air", "Live", "Open-Meteo, and ERA5 for the climate record"]];
  return (
    <section id="data" className="border-t border-line bg-panel"><div className="mx-auto max-w-[96rem] px-5 py-24 md:px-10 md:py-32"><Reveal className="grid gap-6 md:grid-cols-12"><h2 className="text-4xl font-bold leading-[1.02] md:col-span-6 md:text-5xl">Where every number comes from</h2><p className="self-end text-lg leading-relaxed text-muted md:col-span-5 md:col-start-8">Open data, with its limits stated. Where nothing is known, the map says so.</p></Reveal>
      <Reveal className="mt-12"><table className="w-full text-left"><thead className="sr-only"><tr><th>Layer</th><th>Amount</th><th>Source</th></tr></thead><tbody>{rows.map(([a, b, d]) => <tr key={a} className="grid border-t border-line py-4 md:grid-cols-12 md:gap-6"><th scope="row" className="font-display text-lg font-bold md:col-span-3">{a}</th><td className="num font-medium text-accent md:col-span-3">{b}</td><td className="text-muted md:col-span-6">{d}</td></tr>)}</tbody></table>
        <p className="mt-6 max-w-2xl border-t border-line pt-6 leading-relaxed text-muted">Naksha 3D is for early design and study. It does not check ownership or zoning, and nothing here is a government record. Verify land on Bhoomi and Kaveri before you act.</p></Reveal></div></section>
  );
}
export default function Landing({ meta, signedIn }: { meta: Meta | null; signedIn: boolean }) {
  useEffect(() => { let off = () => {}; const on = (e: Event) => { if ((e.target as Element).closest?.('a[href^="/studio"]')) { fetchStudio(); stop(); } }, stop = () => { off(); removeEventListener("pointerover", on); removeEventListener("focusin", on); }; addEventListener("pointerover", on, { passive: true }); addEventListener("focusin", on); if (signedIn) off = whenIdle(fetchStudio, 3500); return stop; }, [signedIn]);
  return (
    <><a href="#model" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-panel focus:p-3">Skip to content</a><Nav signedIn={signedIn} />
      <main className="overflow-x-clip"><Hero meta={meta} signedIn={signedIn} /><Walk /><Flyovers stations={meta?.counts.stations} /><Through /><SunDemo /><Water meta={meta} /><Kinds /><Rush /><More /><Data meta={meta} />
        <section className="relative overflow-hidden"><div className="absolute inset-0"><Shot name="city" alt="" className="object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/80 to-bg/10" /></div><Reveal className="relative mx-auto max-w-[96rem] px-5 py-32 md:px-10 md:py-48"><h2 className="max-w-2xl text-5xl font-extrabold leading-[0.95] md:text-7xl">Find your street.</h2><p className="mt-5 max-w-sm text-lg text-muted">It runs in your browser. All you need is a free account.</p><Link prefetch={false} href="/studio" className="btn-primary mt-8 h-12 px-6 text-base">Open the map<ArrowRight size={18} /></Link></Reveal></section></main>
      <Footer wide built={meta?.built} /></>
  );
}
