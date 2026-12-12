"use client";
import { Boxes, Box, ChevronLeft, ChevronRight, Disc, Footprints, LayoutGrid, Layers2, Minus, Pause, Play, Plus, X } from "lucide-react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Row, Swatch } from "@/components/ui/bits";
import { Sheets } from "@/components/ui/Loader";
import { boot } from "@/lib/boot";
import { clock } from "@/lib/geo/hours";
import { FLAG, HEIGHT_SOURCE } from "@/lib/geo/site";
import { daylight } from "@/lib/geo/sun";
import { api, signInAgain, useStudio, type User } from "@/lib/store";
import { useParts } from "@/lib/use-parts";
import { ANALYSIS, PLATES, plateLabel, type AnalysisKey, type LayerKey } from "@/lib/three/layers";
import { USE } from "@/lib/three/palette";
import CityMap, { cityMap } from "./CityMap";
import Copilot from "./Copilot";
import Panel, { Beside } from "./Panel";
import TopBar from "./TopBar";
import { watch } from "./watch";

const site3d = () => import("./SiteView"), SiteView = dynamic(site3d, { ssr: false });

function Inspector() {
  const s = useParts(), p = s.picked; if (!p || s.walking) return null;
  const flags = [p.e & FLAG.lake && "on a mapped lake", p.e & FLAG.overDrain && "over a stormwater drain", !(p.e & FLAG.overDrain) && p.e & FLAG.drainBuffer && "inside a drain buffer", p.e & FLAG.lostLake && "on a lost lakebed"].filter(Boolean);
  return (
    <motion.aside key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} className="sheet absolute inset-x-3 bottom-20 z-30 p-4 md:inset-x-auto md:bottom-auto md:right-3 md:top-[5.25rem] md:w-72" aria-label="Building details">
      <div className="flex items-start justify-between gap-3"><h2 className="font-bold leading-snug" translate={p.name ? "no" : undefined}>{p.name ?? "Building"}</h2><button type="button" aria-label="Close" onClick={() => s.set({ picked: null })} className="text-muted hover:text-ink"><X size={17} /></button></div>
      <dl className="mt-2"><Row k="Height" v={p.hs === 3 ? "Not known" : `${p.hs === 2 ? "about " : ""}${p.h.toFixed(p.hs === 2 ? 0 : 1)} m`} /><Row k="Use" v={`${(USE[p.use] ?? USE.unknown).label}${p.use !== "unknown" && !p.useMapped ? ", from its area" : ""}`} /></dl><p className="text-xs text-muted">{HEIGHT_SOURCE[p.hs as 0]}</p>
      {flags.length > 0 && <p className="mt-3 rounded-md bg-warn/10 px-3 py-2 text-[13px] text-warn">Footprint is {flags.join(" and ")}. This is a map overlap, not a legal finding.</p>}
      {!s.site && <button type="button" onClick={() => void s.openSite(p.lon, p.lat, s.radius, p.name ?? "Selected site")} className="btn-primary mt-4 w-full"><Box size={16} />Open this site in 3D</button>}
    </motion.aside>
  );
}

const shownPlates = () => { const s = useStudio.getState(); return PLATES.filter((x) => (x in ANALYSIS ? s.plates[x as AnalysisKey] : s.siteLayers[x as LayerKey])); };
const turn = (d: number) => { const s = useStudio.getState(), on = shownPlates(); if (s.plate && on.length) s.set({ plate: on[(on.indexOf(s.plate) + d + on.length) % on.length] }); };
/** What one plate shows, how to read it, and where it comes from. Arrow keys move through the stack. */
function PlateCard() {
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea,select")) return; if (e.key === "ArrowRight" || e.key === "ArrowUp") turn(1); else if (e.key === "ArrowLeft" || e.key === "ArrowDown") turn(-1); else if (e.key === "Escape") useStudio.getState().set({ plate: null }); else return; e.preventDefault(); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  const s = useParts(), k = s.plate; if (!k || !s.exploded) return null; const a = k in ANALYSIS ? (k as AnalysisKey) : null, i = a && s.info[a], on = shownPlates();
  return (
    <motion.aside initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} className="sheet thin-scroll absolute inset-x-3 top-[5.25rem] z-30 max-h-[42dvh] overflow-y-auto p-4 md:inset-x-auto md:right-3 md:max-h-[calc(100dvh-7rem)] md:w-72" aria-label={`About the plate ${plateLabel(k)}`}>
      <div className="flex items-center justify-between gap-2"><h2 className="font-bold leading-snug">{plateLabel(k)}</h2><span className="flex items-center"><span className="num mr-1 text-xs text-muted">{on.indexOf(k) + 1} of {on.length}</span><button type="button" aria-label="Plate below" onClick={() => turn(-1)} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:text-ink"><ChevronLeft size={17} /></button><button type="button" aria-label="Plate above" onClick={() => turn(1)} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:text-ink"><ChevronRight size={17} /></button></span></div>
      {a ? i ? <>{i.note ? <p className="mt-2 text-sm text-warn">{i.note}</p> : <p className="mt-2 text-sm leading-relaxed">{i.fact}</p>}{i.legend.length > 0 && <ul className="mt-3 space-y-1.5">{i.legend.map(([c, l]) => <Swatch key={l} color={c}>{l}</Swatch>)}</ul>}</> : <p className="mt-2 text-sm text-muted">Working it out…</p> : <p className="mt-2 text-sm leading-relaxed">This plate is lifted straight out of the model.</p>}
      {a && <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-muted">{ANALYSIS[a].from}</p>}
      <button type="button" onClick={() => s.set({ plate: null })} className="btn-line mt-4 w-full">{s.layout === "tower" ? "Back to the tower" : "Show all plates"}</button>
    </motion.aside>
  );
}
/** One clock for the sun and the traffic. Playing runs through the daylight, or slowly through day and night while traffic is out. */
function SunBar() {
  const s = useParts(), cars = s.traffic.on, [play, setPlay] = useState(false), f = s.site!.frame, d = daylight(s.day, f.lat, f.lon);
  useEffect(() => { if (!play) return; let r = 0, last = performance.now(), acc = useStudio.getState().minutes, told = 0; const t = (n: number) => { acc += ((n - last) / 1000) * (cars ? 15 : 60); last = n; if (cars) acc %= 1440; else if (acc > d.set + 20) acc = d.rise - 20; const q = useStudio.getState(); if (n - told > 100) { told = n; q.set({ minutes: Math.floor(acc) }); } else q.scene?.setTime(q.day, acc); r = requestAnimationFrame(t); }; r = requestAnimationFrame(t); return () => cancelAnimationFrame(r); }, [play, cars, d.rise, d.set]);
  return <div className="sheet pointer-events-auto flex items-center gap-3 px-3 py-2"><button type="button" onClick={() => setPlay(!play)} aria-label={play ? "Pause the day" : "Play the day"} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-on-accent">{play ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}</button><input type="range" aria-label="Time of day" aria-valuetext={clock(s.minutes)} min={0} max={1439} value={s.minutes} onChange={(e) => { setPlay(false); s.set({ minutes: +e.target.value }); }} style={{ "--v": `${(s.minutes / 1439) * 100}%` } as React.CSSProperties} /><span className="num w-[4.6rem] shrink-0 text-right text-sm font-semibold">{clock(s.minutes)}</span></div>;
}
function ViewBar() {
  const s = useParts(), B = ({ on, label, icon, go }: { on: boolean; label: string; icon: React.ReactNode; go: () => void }) => <button type="button" aria-pressed={on} onClick={go} className={`flex h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold transition-colors ${on ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}>{icon}{label}</button>;
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-[5.5rem] z-10 flex flex-col items-center gap-2 md:bottom-3 md:left-[26rem]">
      {(s.exploded ? s.tab === "sun" || ["shadow", "sunpath", "traffic"].includes(s.plate ?? "") : s.tab === "sun" || s.tab === "traffic" || s.traffic.on || s.extras.sunpath) && <div className="w-full max-w-md"><SunBar /></div>}
      <div className="flex flex-col-reverse items-center gap-2 lg:flex-row"><div className="sheet pointer-events-auto flex p-1"><B on={!s.exploded} label="Model" icon={<Boxes size={17} />} go={() => s.set({ exploded: false, plate: null })} /><B on={s.exploded} label="Explode" icon={<Layers2 size={17} />} go={() => s.set({ exploded: !s.exploded, plate: null, picked: null, placing: null, ...(!s.exploded && innerWidth >= 768 ? { tab: "layers" as const } : {}) })} /><B on={false} label="Walk" icon={<Footprints size={17} />} go={() => { s.set({ exploded: false, plate: null, placing: null, picked: null }); s.scene?.startWalk(); }} /><span aria-hidden className="mx-1 my-2 w-px bg-line" />{([["Zoom out", <Minus key="o" size={17} />, 1.5], ["Zoom in", <Plus key="i" size={17} />, 0.67]] as const).map(([l, i, k]) => <button key={l} type="button" aria-label={l} title={l} onClick={() => s.scene?.zoom(k)} className="grid h-10 w-9 place-items-center rounded-md text-muted transition-colors hover:bg-ink/5 hover:text-ink">{i}</button>)}</div>
        {s.exploded && <div className="sheet pointer-events-auto flex p-1" role="group" aria-label="How to show the plates"><B on={!s.plate && s.layout === "tower"} label="Tower" icon={<Layers2 size={17} />} go={() => s.set({ layout: "tower", plate: null })} /><B on={!s.plate && s.layout === "grid"} label="Side by side" icon={<LayoutGrid size={17} />} go={() => s.set({ layout: "grid", plate: null })} /><B on={!!s.plate} label="One by one" icon={<Disc size={17} />} go={() => { if (!s.plate) s.set({ plate: shownPlates()[0] ?? null, picked: null }); }} /></div>}</div>
    </div>
  );
}
function WalkHud() {
  const s = useParts(), pad = (k: string, l: string, c: string) => <button type="button" aria-label={l} className={`h-14 w-14 touch-none rounded-full border border-line bg-panel/90 text-lg font-bold ${c}`} onPointerDown={() => s.scene?.key(k, true)} onPointerUp={() => s.scene?.key(k, false)} onPointerLeave={() => s.scene?.key(k, false)}>{{ w: "↑", s: "↓", a: "←", d: "→" }[k]}</button>;
  return (<><div className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white mix-blend-difference" aria-hidden />
    <div className="sheet absolute bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 whitespace-nowrap px-4 py-2.5 text-sm"><span className="hidden text-muted md:inline">Click to look around. <b className="text-ink">W A S D</b> to walk, <b className="text-ink">Shift</b> to run, <b className="text-ink">Esc</b> frees the mouse.</span><span className="text-muted md:hidden">Drag to look around</span><button type="button" onClick={() => s.scene?.stopWalk()} className="btn-line h-9">Leave the street</button></div>
    <div className="absolute bottom-24 left-5 z-30 grid grid-cols-3 gap-1.5 md:hidden">{pad("w", "Forward", "col-start-2")}{pad("a", "Left", "col-start-1")}{pad("s", "Back", "")}{pad("d", "Right", "")}</div></>);
}
function Hint() {
  const s = useParts(), p = s.placing; const text = s.choosing ? "Click the map to open that circle in 3D" : p?.kind === "rect" ? "Move over the ground. Press R to turn it, click to place." : p?.kind === "draw" ? p.pts.length < 3 ? "Click each corner of the plot" : "Click the first corner again to finish" : null, why = p && s.preview && !s.preview.allowed ? s.preview.findings.find((f) => f.level === "block") : null;
  return <AnimatePresence>{text && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="pointer-events-none absolute inset-x-3 top-[5.25rem] z-20 flex justify-center" role="status"><div className={`sheet pointer-events-auto flex max-w-full items-center gap-3 px-4 py-2.5 text-sm ${why ? "!border-bad" : ""}`}><span>{why ? <><b className="text-bad">{why.title}.</b> {why.detail}</> : text}</span>{p?.kind === "rect" && <button type="button" onClick={() => s.set({ placing: { ...p, angle: p.angle + Math.PI / 12 } })} className="btn-line h-8 shrink-0 md:hidden">Turn</button>}{p?.kind === "draw" && p.pts.length > 2 && <button type="button" onClick={() => s.place(p.pts)} className="btn-primary h-8 shrink-0">Done</button>}<button type="button" aria-label="Cancel" onClick={() => s.set({ choosing: false, placing: null, preview: null })} className="shrink-0 text-muted hover:text-ink"><X size={16} /></button></div></motion.div>}</AnimatePresence>;
}
function Zoom() { const s = useParts(), z = (d: number) => cityMap.current?.easeTo({ zoom: cityMap.current.getZoom() + d, duration: 250 }); if (s.site) return null; return <div className="sheet absolute bottom-[4.5rem] right-3 z-10 hidden flex-col p-1 md:flex"><button type="button" aria-label="Zoom in" onClick={() => z(1)} className="grid h-9 w-9 place-items-center rounded-md hover:bg-ink/5"><Plus size={17} /></button><button type="button" aria-label="Zoom out" onClick={() => z(-1)} className="grid h-9 w-9 place-items-center rounded-md hover:bg-ink/5"><Minus size={17} /></button><button type="button" onClick={() => { const m = cityMap.current; m?.easeTo(m.getPitch() > 5 ? { pitch: 0, bearing: 0, duration: 600 } : { pitch: 55, bearing: -18, duration: 600 }); }} className="grid h-9 w-9 place-items-center rounded-md text-xs font-bold hover:bg-ink/5" aria-label="Switch between flat and tilted view">3D</button></div>; }

export default function Studio({ user, notice, sewers, banner }: { user: User; notice: string | null; /** Written by an admin, for everyone. */ banner: string; /** The server has BWSSB sewer lines. */ sewers: boolean }) {
  const s = useParts(), once = useRef(false), [told, setTold] = useState(false), [city, setCity] = useState(false);
  useEffect(() => watch(), []);
  // The loading screen goes when the first picture is whole: the map says so itself, a linked site does once it is drawn. After 20 seconds what is there is shown as it is.
  useEffect(() => { const t = setTimeout(boot.done, 20000), u = setTimeout(() => void site3d(), 4000); return () => { clearTimeout(t); clearTimeout(u); }; }, []);
  useEffect(() => { if (s.site && !s.loading) boot.done(); else if (s.loading && boot.get().up) boot.say(s.loading); }, [s.site, s.loading]);
  useEffect(() => { if (once.current) return; once.current = true; useStudio.getState().set({ user, sewers, error: notice, tab: innerWidth < 768 ? null : "layers" }); const q = new URLSearchParams(location.search), lon = Number(q.get("lon")), lat = Number(q.get("lat")), r = Number(q.get("r")); if (q.has("r") && lon && lat) { void site3d(); void useStudio.getState().openSite(lon, lat, Math.max(100, Math.min(700, r || 350)), q.get("name")?.slice(0, 80) || "Selected site"); } }, [user, notice, sewers]);
  useEffect(() => { if (once.current && !useStudio.getState().site && !useStudio.getState().loading) setCity(true); }, [s.site, s.loading]); // a link straight to a site does not need the city map behind it
  useEffect(() => { const f = () => { if (document.visibilityState === "visible") api<{ user: User | null }>("/api/auth/me").then((r) => { if (r.user) useStudio.getState().set({ user: r.user }); else signInAgain(); }).catch(() => {}); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, []);
  return (
    <main className="fixed inset-0 overflow-hidden bg-bg"><h1 className="sr-only">Naksha 3D studio</h1>
      {city && <CityMap hidden={!!s.site} />}{s.site && <SiteView />}
      {!s.walking && <TopBar />}<Panel /><Beside />{s.site && !s.walking && <ViewBar />}{s.walking && <WalkHud />}<Hint /><Zoom />
      <AnimatePresence>{!s.copilot && s.picked && <Inspector />}</AnimatePresence><AnimatePresence>{!s.copilot && !s.picked && s.plate && s.exploded && <PlateCard />}</AnimatePresence><AnimatePresence>{s.copilot && !s.walking && <Copilot />}</AnimatePresence>
      <AnimatePresence>{s.loading && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-40 grid place-items-center bg-bg/70 backdrop-blur-sm" role="status"><div className="flex flex-col items-center gap-4"><Sheets /><p className="font-display font-bold">{s.loading}</p></div></motion.div>}</AnimatePresence>
      {banner && !told && !s.walking && <div role="status" className="sheet absolute bottom-24 left-3 right-3 z-20 flex items-start gap-3 p-3.5 text-sm md:bottom-3 md:left-auto md:w-80"><p className="flex-1 leading-relaxed">{banner}</p><button type="button" aria-label="Dismiss the notice" onClick={() => setTold(true)} className="text-muted hover:text-ink"><X size={16} /></button></div>}
      {s.error && <div role="alert" className="sheet absolute bottom-24 left-1/2 z-50 flex w-[min(30rem,calc(100%-1.5rem))] -translate-x-1/2 items-start gap-3 !border-bad p-4 text-sm md:bottom-5"><p className="flex-1">{s.error}</p><button type="button" aria-label="Dismiss" onClick={() => s.set({ error: null })}><X size={16} /></button></div>}
    </main>
  );
}
