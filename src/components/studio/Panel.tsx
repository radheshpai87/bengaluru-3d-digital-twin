"use client";
import { Building2, Car, Crosshair, Download, Droplets, Eraser, Footprints, Layers, MapPin, MousePointerClick, Pause, PencilLine, Play, RotateCw, Sun, TriangleAlert, Check, Ban, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Choice, Note, Row, Section, Slider, Switch, Swatch } from "@/components/ui/bits";
import { dxf, geojson, model, save, slug, svg } from "@/lib/exports";
import type { Climate } from "@/lib/geo/climate";
import { area } from "@/lib/geo/geometry";
import { findPlot, type Finding } from "@/lib/geo/placement";
import { concern, CONCERN, riskAt, useRisk } from "@/lib/geo/risk";
import { SOURCES } from "@/lib/geo/rules";
import { busy, clock, COUNTS, roadsAt, TOMTOM } from "@/lib/geo/hours";
import { GROUPS as USES, KINDS, kindOf, needs, PARKING_RULE, type Group, type KindId } from "@/lib/geo/kinds";
import { KINDS as VEHICLES } from "@/lib/geo/traffic";
import { SHAPES, thumb, type Shape } from "@/lib/geo/shapes";
import { daylight } from "@/lib/geo/sun";
import { CITY_LAYERS, type CityLayer } from "@/lib/map-style";
import { FINISHES } from "@/lib/project";
import { api, nowMinutes, today, useStudio, type Tab } from "@/lib/store";
import { useParts } from "@/lib/use-parts";
import { fault, track } from "@/lib/track";
import { ANALYSES, ANALYSIS, GROUPS, LAYER_LABEL, LAYERS, pick, SETS, type SetKey } from "@/lib/three/layers";
import { FLOW } from "@/lib/three/cars-key";
import { FLAG_COLORS, HEIGHT_RAMP, HEIGHT_STOPS, SOURCE_COLORS, USE } from "@/lib/three/palette";
import { RainBars, WindRose } from "./charts";
import { cityMap } from "./CityMap";

const TABS: { id: Tab; label: string; icon: typeof Layers; site?: boolean }[] = [
  { id: "layers", label: "Layers", icon: Layers }, { id: "water", label: "Water", icon: Droplets }, { id: "site", label: "Site", icon: MapPin },
  { id: "build", label: "Build", icon: Building2, site: true }, { id: "traffic", label: "Traffic", icon: Car, site: true }, { id: "sun", label: "Sun", icon: Sun, site: true }, { id: "export", label: "Export", icon: Download, site: true },
];
const nf = (n: number, d = 0) => n.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });

interface Live { weather: Record<string, number>; air: Record<string, number> | null; rainToday: number; rainTomorrow: number; hourly: { t: string; mm: number; p: number }[]; at: string }
function useGet<T>(url: string | null) { const [d, set] = useState<{ v?: T; e?: string }>({}); useEffect(() => { if (!url) return; let on = true; set({}); api<T>(url).then((v) => on && set({ v })).catch((e) => on && set({ e: e.message })); return () => { on = false; }; }, [url]); return d; }

function Legend() {
  const { color, set } = useParts();
  return (
    <Section title="Colour buildings by">
      <Choice label="Colour buildings by" value={color} onChange={(v) => set({ color: v })} options={[{ v: "plain", label: "Plain" }, { v: "height", label: "Height" }, { v: "use", label: "Use" }, { v: "source", label: "Height source" }, { v: "flags", label: "On water land" }]} />
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 empty:hidden">
        {color === "height" && HEIGHT_RAMP.map((c, i) => <Swatch key={c} color={c}>{i ? `${HEIGHT_STOPS[i]} m` : "3 m or less"}{i === HEIGHT_RAMP.length - 1 ? " and above" : ""}</Swatch>)}
        {color === "use" && Object.values(USE).map((u) => <Swatch key={u.label} color={u.color}>{u.label}</Swatch>)}
        {color === "source" && ["Mapped height", "Mapped floors", "Satellite estimate", "No data"].map((l, i) => <Swatch key={l} color={SOURCE_COLORS[i]}>{l}</Swatch>)}
        {color === "flags" && <><Swatch color={FLAG_COLORS.overDrain}>Over a drain</Swatch><Swatch color={FLAG_COLORS.drainBuffer}>In a drain buffer</Swatch><Swatch color={FLAG_COLORS.lake}>On a lake</Swatch><Swatch color={FLAG_COLORS.lostLake}>On a lost lakebed</Swatch></>}
      </ul>
    </Section>
  );
}
/** Choose what is in the stack. A set is a starting point; every plate can still be switched by itself. */
function PlatesList() {
  const s = useParts(), n = ANALYSES.filter((k) => s.plates[k]).length, set = (Object.keys(SETS) as SetKey[]).find((k) => SETS[k].keys.length === n && SETS[k].keys.every((x) => s.plates[x])), put = (p: typeof s.plates) => s.set({ plates: p, plate: null });
  return (<>
    <Section title="Plates" aside={<span className="num text-xs text-muted">{n + LAYERS.filter((k) => s.siteLayers[k]).length} shown</span>}><Choice label="Set of plates" value={set ?? ("" as SetKey)} onChange={(k) => put(pick(SETS[k].keys))} options={(Object.keys(SETS) as SetKey[]).map((v) => ({ v, label: SETS[v].label }))} /><p className="mt-2.5 text-[13px] text-muted">Click a plate or its name to see it on its own.</p>{s.layout === "tower" && <div className="mt-3"><Slider label="Space between plates" min={0.6} max={3} step={0.1} value={s.spacing} onChange={(v) => s.set({ spacing: v, plate: null })} show={`${s.spacing.toFixed(1)}×`} /></div>}</Section>
    <Section title="Model">{LAYERS.map((k) => <Switch key={k} label={LAYER_LABEL[k]} on={s.siteLayers[k]} onChange={(v) => s.set({ plate: null, siteLayers: { ...s.siteLayers, [k]: v } })} />)}</Section>
    {GROUPS.map((g) => <Section key={g} title={g}>{ANALYSES.filter((k) => ANALYSIS[k].group === g).map((k) => <Switch key={k} label={ANALYSIS[k].label} on={s.plates[k]} onChange={(v) => put({ ...s.plates, [k]: v })} />)}</Section>)}
  </>);
}
function LayersTab() {
  const s = useParts(), G: [string, CityLayer[]][] = [["City", ["buildings", "roads", "transit", "trees", "green", "satellite"]], ["Water and ground", ["water", "drains", "lost", "contours", "relief"]], ["Places", ["wards", "bus", "places"]], ["Planning", ["open"]]];
  if (s.site && s.exploded) return <PlatesList />;
  if (s.site) return (<>
    <Section title="Show">{LAYERS.map((k) => <Switch key={k} label={LAYER_LABEL[k]} on={s.siteLayers[k]} onChange={(v) => s.set({ siteLayers: { ...s.siteLayers, [k]: v } })} />)}</Section>
    <Section title="Extras">
      <Switch label="Shadows" on={s.extras.shadows} onChange={(v) => s.set({ extras: { ...s.extras, shadows: v } })} /><Switch label="Sun path" on={s.extras.sunpath} onChange={(v) => s.set({ extras: { ...s.extras, sunpath: v } })} />
      <Switch label="Street lights" hint="They come on at dusk. Placed at normal spacing: the real ones are not mapped." on={s.extras.lamps} onChange={(v) => s.set({ extras: { ...s.extras, lamps: v } })} /><Switch label="Windows" hint="Drawn for scale. Real facades are not in the data." on={s.extras.windows} onChange={(v) => s.set({ extras: { ...s.extras, windows: v } })} /><Switch label="Contours, every 5 m" on={s.extras.contours} onChange={(v) => s.set({ extras: { ...s.extras, contours: v } })} />
      <Switch label="Open ground" on={s.extras.open} onChange={(v) => s.set({ extras: { ...s.extras, open: v } })} /><Switch label="Lost lakebeds" on={s.extras.lost} onChange={(v) => s.set({ extras: { ...s.extras, lost: v } })} />
    </Section><Legend /></>);
  return (<>{G.map(([t, ks]) => <Section key={t} title={t}>{ks.map((k) => <Switch key={k} label={CITY_LAYERS[k].label} hint={k === "open" ? "Nothing mapped here and outside lake, drain and reserved land" : k === "transit" ? "Dashed metro lines are underground or not open yet" : undefined} on={s.layers[k]} onChange={() => s.toggle(k)} />)}</Section>)}<Legend /></>);
}

function WaterTab() {
  const s = useParts(), risk = useRisk(), [by, setBy] = useState<"waterlogging" | "on_drain_buffer" | "on_lost_lake">("waterlogging"), c = s.site ? [s.site.frame.lon, s.site.frame.lat] : [77.59, 12.97], live = useGet<Live>(`/api/live?lat=${c[1].toFixed(2)}&lon=${c[0].toFixed(2)}`);
  useEffect(() => { const q = useStudio.getState(); if (!q.site && !q.layers.risk && !q.layers.encroach) q.set({ layers: { ...q.layers, risk: true, drains: true } }); }, []);
  const top = useMemo(() => risk ? [...risk.meta.wards].sort((a, b) => (b[by] ?? 0) - (a[by] ?? 0)).slice(0, 12) : [], [risk, by]), here = risk && s.site ? riskAt(risk, s.site.frame.lon, s.site.frame.lat) : null, next24 = live.v ? live.v.hourly.filter((h) => Date.parse(h.t + "+05:30") > Date.now() - 3600000).slice(0, 24).reduce((a, h) => a + h.mm, 0) : 0;
  const level = (q: number) => CONCERN.findLast((k) => q >= k.at)?.label ?? "Very low";
  return (<>
    {here && <Section title="At this site"><dl><Row k="Susceptibility" v={`higher than ${nf(here.score * 100)}% of the city`} /><Row k={`Concern at ${s.rain} mm a day`} v={level(concern(here.score, s.rain))} />{here.sinkM > 0.1 && <Row k="Sits in a hollow about" v={`${here.sinkM.toFixed(1)} m deep`} />}</dl></Section>}
    {s.site && !here && <Section title="At this site"><Note>The waterlogging map covers the Greater Bengaluru area, where official drain maps exist. This site is outside it.</Note></Section>}
    {!s.site && <Section title="Show on the map"><Switch label="Waterlogging" on={s.layers.risk} onChange={() => s.toggle("risk")} /><Switch label="Encroachment heatmap" hint="Buildings on lakes and drain buffers" on={s.layers.encroach} onChange={() => s.toggle("encroach")} /><Switch label="Stormwater drains" on={s.layers.drains} onChange={() => s.toggle("drains")} /><Switch label="Lost lakes" on={s.layers.lost} onChange={() => s.toggle("lost")} /></Section>}
    <Section title="Rain in a day" aside={live.v && <button type="button" className="link text-[13px]" onClick={() => s.set({ rain: Math.max(5, Math.min(180, Math.round(next24))) })}>Use forecast</button>}>
      <Slider label="Rainfall" min={5} max={180} step={5} value={s.rain} onChange={(v) => s.set({ rain: v })} show={`${s.rain} mm`} />
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">{CONCERN.map((k) => <Swatch key={k.label} color={`rgb(${k.color.join(",")})`}>{k.label}</Swatch>)}</ul>
      <p className="mt-3 text-[13px] text-muted">{live.v ? <>Forecast for the next 24 hours: <b className="num text-ink">{next24.toFixed(1)} mm</b>. Open-Meteo, {new Date(live.v.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}.</> : live.e ?? "Getting the forecast…"}</p>
    </Section>
    {risk && <Section title="Wards"><Choice label="Rank wards by" value={by} onChange={setBy} options={[{ v: "waterlogging", label: "Waterlogging" }, { v: "on_drain_buffer", label: "Drain buffers" }, { v: "on_lost_lake", label: "Lost lakes" }]} />
      <ol className="mt-3">{top.map((w, i) => <li key={w.ward} className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5 text-sm last:border-0"><span className="truncate"><span className="num mr-2 inline-block w-5 text-muted">{i + 1}</span>{w.ward.replace(/^\d+ - /, "")}<span className="text-muted"> · {w.corp}</span></span><span className="num font-semibold">{by === "waterlogging" ? nf((w.waterlogging ?? 0) * 100) : nf(w[by])}</span></li>)}</ol>
      <p className="mt-2 text-xs text-muted">{by === "waterlogging" ? "Average susceptibility, 0 to 100." : "Number of buildings."}</p></Section>}
    <Section title="How far to trust this"><Note>This ranks places by how easily water collects: hollows, height above the nearest drain, upstream runoff, paving and lost lakebeds. It is not a flood forecast and has no pipe or depth data.{risk && ` Against ${Object.keys(risk.meta.check.places).length} places widely reported as flooding, it scored them above a random spot ${nf(risk.meta.check.auc_vs_random * 100)}% of the time.`} “On water land” means a footprint overlaps a mapped drain buffer or lakebed. It does not prove illegal building.</Note></Section>
  </>);
}

function SiteTab() {
  const s = useParts(), m = s.site, at = m ? `lat=${m.frame.lat.toFixed(2)}&lon=${m.frame.lon.toFixed(2)}` : null, live = useGet<Live>(at && `/api/live?${at}`), cl = useGet<Climate & { years: number[] }>(at && `/api/climate?${at}`);
  const sum = useMemo(() => { if (!m) return null; const A = Math.PI * m.radius ** 2, hs = m.buildings.map((b) => b.h).sort((a, b) => a - b); return { cover: m.buildings.reduce((a, b) => a + area(b.rings[0]) - b.rings.slice(1).reduce((x, r) => x + area(r), 0), 0) / A, med: hs[hs.length >> 1] ?? 0, max: hs[hs.length - 1] ?? 0, known: m.buildings.filter((b) => b.hs < 2).length, flagged: m.buildings.filter((b) => b.e).length, z: [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [0.5, 0.95].map((r) => m.elevation([Math.cos(i * 0.785) * r * m.radius, Math.sin(i * 0.785) * r * m.radius]))), open: m.open.length }; }, [m]);
  if (!m || !sum) return (
    <Section title="Open a site in 3D"><Note>Pick a circle anywhere in Bengaluru. You get its buildings, streets, trees and terrain as one model you can walk through, take apart and build on.</Note>
      <div className="mt-4"><Slider label="Radius" min={150} max={700} step={50} value={s.radius} onChange={(v) => s.set({ radius: v })} show={`${s.radius} m`} /></div>
      <button type="button" onClick={() => { s.set({ choosing: !s.choosing }); if (innerWidth < 768) s.set({ tab: null }); }} className={`mt-3 w-full ${s.choosing ? "btn-line" : "btn-primary"}`}>{s.choosing ? <><X size={16} />Cancel</> : <><Crosshair size={16} />Choose on the map</>}</button>
      <button type="button" disabled={!!s.loading} onClick={() => { const c = cityMap.current?.getCenter(); if (c) void s.openSite(c.lng, c.lat, s.radius, "Selected site"); }} className="btn-quiet mt-1 w-full">Use the middle of the screen</button></Section>);
  const w = live.v?.weather;
  return (<>
    <Section title={m.name}><dl><Row k="Ward" v={m.ward ? `${m.ward.name}${m.ward.corp ? `, ${m.ward.corp}` : ""}` : "Outside city wards"} /><Row k="Coordinates" v={`${m.frame.lat.toFixed(5)}, ${m.frame.lon.toFixed(5)}`} /><Row k="Ground level" v={`${nf(m.elevation([0, 0]))} m`} /><Row k="Rise across the site" v={`${nf(Math.max(...sum.z) - Math.min(...sum.z))} m`} /></dl></Section>
    <Section title="What is here"><dl><Row k="Buildings" v={nf(m.buildings.length)} /><Row k="Ground covered by buildings" v={`${nf(sum.cover * 100)}%`} /><Row k="Typical height" v={`${nf(sum.med, 1)} m`} /><Row k="Tallest" v={`${nf(sum.max)} m`} /><Row k="Trees detected" v={nf(m.trees.length)} /><Row k="Bus stops" v={nf(m.bus.length)} /><Row k="Metro stations" v={m.stations.map((x) => x.name).join(", ") || "None inside"} /><Row k="Buildings on water land" v={nf(sum.flagged)} tone={sum.flagged ? "text-warn" : ""} /></dl>
      <p className="mt-2 text-xs leading-relaxed text-muted">{nf(sum.known)} heights are mapped. The rest are satellite estimates, typically within 3 m for low buildings and 11 m for towers.</p></Section>
    <Section title="Right now">{w ? <dl><Row k="Temperature" v={`${nf(w.temperature_2m, 1)} °C`} /><Row k="Humidity" v={`${nf(w.relative_humidity_2m)}%`} /><Row k="Wind" v={`${nf(w.wind_speed_10m, 1)} m/s`} /><Row k="Rain today" v={`${nf(live.v!.rainToday, 1)} mm`} />{live.v!.air && <Row k="Air quality index (US)" v={nf(live.v!.air.us_aqi)} />}</dl> : <Note>{live.e ?? "Getting the weather…"}</Note>}</Section>
    <Section title="Where the wind comes from" aside={cl.v && <span className="text-xs text-muted">{cl.v.years.join("–")}</span>}>{cl.v ? <WindRose c={cl.v} /> : <Note>{cl.e ?? "Reading three years of records…"}</Note>}</Section>
    {cl.v && <Section title="Rain through the year" aside={<span className="num text-xs text-muted">{nf(cl.v.annualRain)} mm a year</span>}><RainBars c={cl.v} /></Section>}
  </>);
}

const ICON = { block: <Ban size={16} className="mt-0.5 shrink-0 text-bad" />, check: <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" />, ok: <Check size={16} className="mt-0.5 shrink-0 text-leaf" /> };
export const Findings = ({ list }: { list: Finding[] }) => <ul className="space-y-3">{list.map((f) => <li key={f.title} className="flex gap-2.5">{ICON[f.level]}<div className="min-w-0"><p className="text-sm font-semibold">{f.title}</p><p className="text-[13px] leading-snug text-muted">{f.detail}</p>{f.source && (f.source.url ? <a href={f.source.url} target="_blank" rel="noreferrer" className="link mt-0.5 block text-xs text-muted">{f.source.title}</a> : <p className="mt-0.5 text-xs text-muted/80">{f.source.title}</p>)}</div></li>)}</ul>;
const SIZES: [number, number][] = [[30, 40], [40, 60], [50, 80], [100, 150]], FT = 0.3048;
/** Homes, business or public, then the kind itself. */
function KindPicker() {
  const s = useParts(), k = s.design?.kind ?? s.wants, g = kindOf(k).group, ids = (Object.keys(KINDS) as KindId[]).filter((x) => kindOf(x).group === g);
  return (<Section title="What are you building?"><Choice label="Use" value={g} onChange={(v) => s.chooseKind((Object.keys(KINDS) as KindId[]).find((x) => kindOf(x).group === v)!)} options={(Object.keys(USES) as Group[]).map((v) => ({ v, label: USES[v] }))} />
    <div role="radiogroup" aria-label="Kind of building" className="mt-2.5 grid grid-cols-2 gap-1.5">{ids.map((id) => <button key={id} type="button" role="radio" aria-checked={k === id} onClick={() => s.chooseKind(id)} className={`rounded-md border px-3 py-2 text-left transition-colors ${k === id ? "border-accent bg-accent/5" : "border-line hover:border-ink/40"}`}><span className="block text-sm font-semibold leading-snug">{kindOf(id).label}</span><span className="block text-xs leading-snug text-muted">{kindOf(id).hint}</span></button>)}</div></Section>);
}
/** How many cars there must be, how many are drawn, and where to put more. */
function Parking() {
  const s = useParts(), d = s.design!, m = s.mass!, q = s.plan!, n = needs(d.kind, m.builtUp, m.footprint, d.home, d.across * d.deep), below = (q.under?.bays.length ?? 0) * (q.under?.levels ?? 0), have = q.bays.length + below, short = n.cars !== null && have < n.cars;
  return (<Section title="Parking"><div className="space-y-3"><Switch label="Parking under the building" hint="An open floor on columns, 3 m high" on={d.stilt} onChange={(v) => s.updateDesign({ stilt: v })} /><Slider label="Basement floors" min={0} max={3} value={d.basements} onChange={(v) => s.updateDesign({ basements: v })} show={d.basements ? String(d.basements) : "None"} /></div>
    {q.under && <div className="mt-2">{s.look ? <><Choice label="Basement floor" value={String(s.look)} onChange={(v) => s.set({ look: +v })} options={Array.from({ length: q.under.levels }, (_, i) => ({ v: String(i + 1), label: `B${i + 1}` }))} /><button type="button" onClick={() => s.set({ look: null })} className="btn-line mt-2 w-full">Close the ground</button></> : <button type="button" onClick={() => s.set({ look: 1, exploded: false, plate: null, picked: null })} className="btn-line w-full"><Layers size={16} />Look underground</button>}</div>}
    <dl className="mt-3">{n.cars !== null && <Row k="Cars the bye-laws ask for" v={nf(n.cars)} />}<Row k="Spaces drawn" v={nf(have)} tone={short ? "text-warn" : ""} />{below > 0 && <Row k="Of those, underground" v={`${nf(below)} on ${d.basements} ${d.basements === 1 ? "floor" : "floors"}`} />}{n.lorries > 0 && <Row k="Lorry spaces needed" v={nf(n.lorries)} />}</dl>
    {short && <p className="mt-1 text-sm text-warn">{nf(n.cars! - have)} more needed. {d.basements < 3 ? "Add a basement floor" : "Use a bigger plot"}, {d.stilt ? "or build less." : "or raise the building on columns."}</p>}
    <p className="mt-2 text-xs leading-relaxed text-muted">{n.how.replace(/\.?$/, ".")} Spaces are 3 by 6 m, the smallest allowed. <a className="link" href={PARKING_RULE.url} target="_blank" rel="noreferrer">{PARKING_RULE.title}</a></p></Section>);
}

const ShapeIcon = ({ k }: { k: Shape }) => <svg width="34" height="34" viewBox="-0.06 -0.06 1.12 1.12" aria-hidden>{thumb(k).map((b, i) => b ? <rect key={i} x={b[0]} y={1 - b[3]} width={b[2] - b[0]} height={b[3] - b[1]} fill="currentColor" opacity={k === "podium" || k === "steps" ? 0.3 + i * 0.2 : 0.75} /> : <circle key={i} cx=".5" cy=".5" r=".5" fill="currentColor" opacity=".75" />)}</svg>;
function BuildTab() {
  const s = useParts(), [size, setSize] = useState(0), [msg, setMsg] = useState(""), d = s.design, m = s.mass;
  const ideal = kindOf(s.wants).plot, sizes = [ideal, ...SIZES.filter((x) => x[0] !== ideal[0] || x[1] !== ideal[1])].slice(0, 4), [own, setOwn] = useState<[string, string]>(["", ""]), mine = own.map(Number), [w, h] = mine[0] >= 15 && mine[1] >= 15 ? mine : sizes[Math.min(size, 3)];
  const start = (a: number, b: number) => { setMsg(""); s.set({ placing: { kind: "rect", w: a * FT, d: b * FT, angle: 0 }, exploded: false }); if (innerWidth < 768) s.set({ tab: null }); };
  const suggest = () => { const r = findPlot(s.site!, w * FT, h * FT); if (!r) return setMsg(`No open ground here fits a ${w} × ${h} ft plot beside a road. Try a smaller plot or another site.`); setMsg(""); s.place(r); s.scene?.focus([(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2], 70 + Math.max(w, h) * FT * 1.5); };
  return (<><KindPicker />
    {!d && <><Section title="Place a plot"><Note>The plot turns red wherever something already stands, and cannot be dropped there.</Note>
      <div className="mt-3 grid grid-cols-2 gap-2">{sizes.map(([a, b], i) => <button key={`${a}x${b}`} type="button" onClick={() => { setOwn(["", ""]); setSize(i); start(a, b); }} aria-pressed={w === a && h === b} className={`rounded-md border px-3 py-2 text-left transition-colors ${w === a && h === b ? "border-accent bg-accent/5" : "border-line hover:border-ink/40"}`}><span className="num block text-sm font-semibold">{a} × {b} ft</span><span className="num text-xs text-muted">{nf(a * b)} sq ft{i ? "" : ", fits well"}</span></button>)}</div>
      <form className="mt-2 flex items-center gap-2 text-sm" onSubmit={(e) => { e.preventDefault(); if (mine[0] >= 15 && mine[1] >= 15) start(w, h); }}>{(["Width", "Depth"] as const).map((l, i) => <input key={l} type="number" min={15} max={1500} placeholder={`${l}, ft`} aria-label={`${l} of your own plot in feet`} value={own[i]} onChange={(e) => setOwn(i ? [own[0], e.target.value] : [e.target.value, own[1]])} className="field h-10 min-w-0 flex-1" />)}<button disabled={!(mine[0] >= 15 && mine[1] >= 15)} className="btn-line shrink-0">Place</button></form>
      <button type="button" onClick={suggest} className="btn-primary mt-3 w-full"><MousePointerClick size={16} />Find a spot that fits</button>
      <button type="button" onClick={() => { s.set({ placing: { kind: "draw", pts: [] }, exploded: false }); if (innerWidth < 768) s.set({ tab: null }); }} className="btn-quiet mt-1 w-full"><PencilLine size={16} />Draw the corners yourself</button>{msg && <p role="status" className="mt-2 text-sm text-warn">{msg}</p>}</Section>
      {s.preview && !s.preview.allowed && <Section title="Why not here"><Findings list={s.preview.findings.filter((f) => f.level === "block")} /></Section>}</>}
    {d && m && s.placement && <>
      <Section title="Shape" aside={<button type="button" onClick={s.clearDesign} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-bad"><Eraser size={14} />Remove</button>}>
        <div role="radiogroup" aria-label="Building shape" className="grid grid-cols-3 gap-1.5">{(Object.keys(SHAPES) as Shape[]).map((k) => <button key={k} type="button" role="radio" aria-checked={d.shape === k} onClick={() => s.updateDesign({ shape: k })} className={`flex flex-col items-center gap-1.5 rounded-md border px-1 py-2 text-xs font-medium transition-colors ${d.shape === k ? "border-accent bg-accent/5 text-ink" : "border-line text-muted hover:border-ink/40 hover:text-ink"}`}><ShapeIcon k={k} />{SHAPES[k].label}</button>)}</div>
        <div className="mt-3 space-y-3"><Slider label="Uses this much of the buildable width and depth" min={0.5} max={1} step={0.01} value={d.size} onChange={(v) => s.updateDesign({ size: v })} show={`${nf(d.size * 100)}%`} />{d.across * d.deep > 1 || ["complex", "villas", "techpark"].includes(d.kind) ? <><Slider label="Blocks side by side" min={1} max={8} value={d.across} onChange={(v) => s.updateDesign({ across: v })} /><Slider label="Rows of blocks" min={1} max={10} value={d.deep} onChange={(v) => s.updateDesign({ deep: v })} /><Slider label="Space between blocks" min={3} max={50} value={d.gap} onChange={(v) => s.updateDesign({ gap: v })} show={`${nf(d.gap)} m`} /></> : null}{SHAPES[d.shape].wings && <Slider label="Wing thickness" min={0.18} max={0.46} step={0.01} value={d.wing} onChange={(v) => s.updateDesign({ wing: v })} show={`${nf(d.wing * 100)}%`} />}
          {!["block", "round", "podium"].includes(d.shape) && <button type="button" onClick={() => s.updateDesign({ turn: (d.turn + 1) % 4 })} className="btn-line h-9 w-full"><RotateCw size={15} />Turn the shape</button>}</div></Section>
      <Section title="Building"><div className="space-y-3"><Slider label="Floors" min={1} max={30} value={d.floors} onChange={(v) => s.updateDesign({ floors: v })} show={d.floors === 1 ? "Ground only" : `${d.stilt ? "Stilt + " : "G+"}${d.stilt ? d.floors : d.floors - 1}`} /><Slider label="Floor height" min={2.8} max={4.5} step={0.1} value={d.floorHeight} onChange={(v) => s.updateDesign({ floorHeight: v })} show={`${d.floorHeight.toFixed(1)} m`} /><Slider label="Road width" min={3} max={40} step={0.5} value={d.roadWidth} onChange={(v) => s.updateDesign({ roadWidth: v })} show={`${d.roadWidth} m`} /><Slider label="Permitted floor area ratio" min={0.5} max={4} step={0.05} value={d.far} onChange={(v) => s.updateDesign({ far: v })} show={d.far.toFixed(2)} />{kindOf(d.kind).unit === "homes" && d.kind !== "villas" && <Slider label="Size of one home" min={30} max={400} step={5} value={d.home} onChange={(v) => s.updateDesign({ home: v })} show={`${nf(d.home)} m² · ${nf(d.home / FT ** 2)} sq ft`} />}</div>
        <p className="mb-1.5 mt-1 text-sm text-muted">Finish</p><Choice label="Finish" value={d.finish} onChange={(v) => s.updateDesign({ finish: v })} options={FINISHES.map((v) => ({ v, label: v[0].toUpperCase() + v.slice(1) }))} />
        <p className="mt-3 text-xs leading-relaxed text-muted">Road width is typical for the road class unless mapped, so measure it. Enter the floor area ratio from your zoning certificate: 1.75 is only a common starting value. Ground coverage limits are not checked.</p></Section>
      {s.plan && <Section title="Boundary and gate" aside={s.plan.gate && (d.gateAt >= 0 || d.gateEdge >= 0) ? <button type="button" className="link text-[13px]" onClick={() => s.updateDesign({ gateAt: -1, gateEdge: -1 })}>Best position</button> : undefined}>
        <div className="space-y-3"><Slider label="Wall height" min={0} max={2.4} step={0.1} value={d.wallHeight} onChange={(v) => s.updateDesign({ wallHeight: v })} show={d.wallHeight ? `${d.wallHeight.toFixed(1)} m` : "No wall"} />
          {s.plan.sides.length > 1 && <div><p className="mb-1.5 text-sm text-muted">Gate opens onto</p><Choice label="Gate opens onto" value={String(s.plan.gate?.edge ?? -1)} onChange={(v) => s.updateDesign({ gateEdge: +v, gateAt: -1 })} options={s.plan.sides.map((x, i) => ({ v: String(x.edge), label: `${x.road || "Side"} ${s.plan!.sides.filter((y) => y.road === x.road).length > 1 ? i + 1 : ""}`.trim().replace(/^an? unnamed/, "Unnamed") }))} /></div>}
          {s.plan.gate && <Slider label="Gate position" min={0} max={1} step={0.01} value={s.plan.gate.t} onChange={(v) => s.updateDesign({ gateAt: v })} show={d.gateAt < 0 ? "Best" : `${nf(s.plan.gate.t * 100)}% along`} />}<Slider label="Gate and driveway width" min={2.4} max={9} step={0.1} value={d.gateWidth} onChange={(v) => s.updateDesign({ gateWidth: v })} show={`${d.gateWidth.toFixed(1)} m`} /></div>
        {s.plan.gate && <button type="button" onClick={() => { const g = s.plan!.gate!, far: [number, number] = [g.at[0] + g.out[0] * 11, g.at[1] + g.out[1] * 11]; s.set({ exploded: false, plate: null, picked: null }); s.scene?.startWalk(far, g.at); }} className="btn-line mt-3 w-full"><Footprints size={16} />Stand at the gate</button>}
        <dl className="mt-3"><Row k="From gate to street" v={s.plan.access ? (s.plan.access.length < 1 ? "Opens onto it" : `${nf(s.plan.access.length)} m`) : "No clear way"} tone={s.plan.access ? "" : "text-bad"} /><Row k="To the main road" v={s.plan.route ? (s.plan.route.length < 5 ? `${s.plan.route.road}, at the gate` : `${nf(s.plan.route.length)} m to ${s.plan.route.road}`) : "Not inside this circle"} /><Row k="Unpaved ground" v={`${nf(s.plan.open * 100)}%`} /></dl>
        <p className="mt-2 text-xs leading-relaxed text-muted">The pink line is the way to the main road. Driveways must be at least 3 m wide, and setbacks must stay unpaved. Wall height and gate width are your choice here: we could not find the current rule, so ask the sanctioning authority.</p></Section>}
      {s.plan && <Parking />}
      {m.problems.length ? <Section title="Needs changing"><ul className="space-y-2">{m.problems.map((p) => <li key={p} className="flex gap-2.5 text-sm">{ICON.block}<span>{p}</span></li>)}</ul></Section> : <Section title="Within the limits checked"><p className="flex gap-2.5 text-sm">{ICON.ok}Fits the setbacks, the height limit for this plot and the floor area ratio you entered.</p></Section>}
      <Section title="Numbers"><dl>{((n) => n.units > 0 && n.name !== "home" && <Row k={n.name[0].toUpperCase() + n.name.slice(1)} v={`About ${nf(n.units)}`} />)(needs(d.kind, m.builtUp, m.footprint, d.home, d.across * d.deep))}<Row k="Plot" v={`${nf(s.placement.area)} m² · ${nf(s.placement.area / FT ** 2)} sq ft`} /><Row k="Footprint" v={`${nf(m.footprint)} m² (${nf(m.coverage * 100)}%)`} /><Row k="Built-up area" v={`${nf(m.builtUp)} m² · ${nf(m.builtUp / FT ** 2)} sq ft`} /><Row k="Floor area ratio" v={`${m.far.toFixed(2)} of ${m.farLimit.toFixed(2)}`} tone={m.far > m.farLimit + 0.005 ? "text-bad" : ""} /><Row k={m.limit && !m.limit.counts && m.stilt ? "Height without stilts" : "Height"} v={`${(m.height - (m.limit && !m.limit.counts ? m.stilt : 0)).toFixed(1)} m${m.limit ? ` of ${m.limit.m} m` : ""}`} tone={m.problems.some((p) => p.startsWith("Height")) ? "text-bad" : ""} /><Row k="Setbacks, front and rear" v={`${m.setbacks.front.toFixed(2)} m, ${m.setbacks.rear.toFixed(2)} m`} /><Row k="Setbacks, sides" v={`${m.setbacks.left.toFixed(2)} m, ${m.setbacks.right.toFixed(2)} m`} /></dl>
        <p className="mt-2 text-xs leading-relaxed text-muted">{m.setbacks.note}. <a className="link" href={SOURCES.setbacks.url} target="_blank" rel="noreferrer">{SOURCES.setbacks.title}</a></p></Section>
      <Section title="What the check found"><Findings list={[...s.placement.findings, ...(s.plan?.notes ?? [])]} /></Section>
      <Section title="Verify with the government"><Note>Naksha 3D cannot read ownership, encumbrance or khata records. Look them up on the official portals.</Note><ul className="mt-2 space-y-1.5 text-sm">{[["Bhoomi: RTC and mutation records", "https://landrecords.karnataka.gov.in/"], ["Kaveri: encumbrance certificate", "https://kaveri.karnataka.gov.in/"], ["e-Aasthi: khata", "https://bbmpeaasthi.karnataka.gov.in/"], ["Karnataka One: citizen services", "https://www.karnatakaone.gov.in/"]].map(([t, u]) => <li key={u}><a className="link" href={u} target="_blank" rel="noreferrer">{t}</a></li>)}</ul></Section></>}
  </>);
}
const HOURS = [["Morning rush", 630], ["Afternoon", 840], ["Evening rush", 1110], ["11 pm", 1380], ["3 am", 180]] as const;
function TrafficTab() {
  const s = useParts(), t = s.traffic, now = roadsAt(s.day, s.minutes), date = new Date(`${s.day}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" }), i = s.trafficInfo, flown = useRef(!!i), put = (p: Partial<typeof t>) => s.set({ traffic: { ...t, ...p } });
  useEffect(() => { if (!t.on) flown.current = false; else if (i?.spot && !flown.current) { flown.current = true; const q = useStudio.getState(); if (!q.exploded && !q.walking) q.scene?.focus(i.spot.at, 130); } }, [t.on, i]);
  return (<>
    <Section title="Traffic in this circle"><Note>The streets fill up and empty with the clock. Choose a time, or drag the slider below the model.</Note>
      <div className="mt-3 flex flex-wrap gap-1.5">{[["Now", -1] as const, ...HOURS].map(([l, m]) => <button key={l} type="button" aria-pressed={s.minutes === m} onClick={() => s.set(m < 0 ? { day: today(), minutes: nowMinutes() } : { minutes: m })} className={`h-8 rounded-md border px-3 text-[13px] font-medium ${s.minutes === m ? "border-ink bg-ink text-bg" : "border-line text-muted hover:text-ink"}`}>{l}</button>)}</div>
      <p className="mt-3 text-sm"><span className="font-semibold">{date}, {clock(s.minutes)}.</span> <span className="text-muted">{busy(now.share)}</span></p>
      <button type="button" onClick={() => put({ on: !t.on, rate: t.rate || 1 })} className={`mt-3 w-full ${t.on ? "btn-line" : "btn-primary"}`}>{t.on ? <><X size={16} />Clear the streets</> : <><Car size={16} />Start the traffic</>}</button></Section>
    {t.on && !i && <Section title="Filling the streets"><Note>Reading the road network and letting the first queues build…</Note></Section>}
    {t.on && i && <><Section title="Busiest junction now">{i.spot ? <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => { s.set({ exploded: false, plate: null }); s.scene?.focus(i.spot!.at, 130); }} className="btn-line"><Crosshair size={16} />Fly there</button><button type="button" onClick={() => { s.set({ exploded: false, plate: null, picked: null }); s.scene?.startWalk(i.spot!.at, i.spot!.look); }} className="btn-line"><Footprints size={16} />Stand there</button></div> : <Note>No main road crosses this circle, so there is no queue to visit.</Note>}</Section><Section title="Speed of time"><div className="flex items-center gap-1.5"><button type="button" aria-label={t.rate ? "Pause the traffic" : "Run the traffic"} onClick={() => put({ rate: t.rate ? 0 : 1 })} className="grid h-8 w-10 place-items-center rounded-md border border-line hover:border-ink/40">{t.rate ? <Pause size={15} /> : <Play size={15} />}</button><Choice label="Speed of time" value={String(t.rate)} onChange={(v) => put({ rate: +v })} options={[1, 2, 5].map((v) => ({ v: String(v), label: v === 1 ? "Real time" : `${v}×` }))} /></div><div className="mt-2"><Switch label="Colour streets by speed" on={t.flow} onChange={(v) => put({ flow: v })} /></div><ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5">{FLOW.map(([, c, l]) => <Swatch key={l} color={c}>{l}</Swatch>)}</ul></Section>
      <Section title="Now"><dl><Row k="Vehicles" v={nf(i.stats.vehicles)} />{VEHICLES.map((k, n) => <Row key={k.id} k={k.label} v={nf(i.stats.kinds[n])} />)}<Row k="Average on main roads" v={`${nf(i.stats.kmh, 1)} km/h`} /><Row k="City average at this hour" v={`${nf(now.kmh, 1)} km/h`} /><Row k="Standing still" v={`${nf(i.stats.jammed * 100)}%`} /><Row k="Mapped signals" v={nf(i.signals)} /></dl></Section>
      {i.worst.length > 0 && <Section title="Slowest main roads here"><ol>{i.worst.map(([n, v]) => <li key={n} className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5 text-sm last:border-0"><span className="truncate">{n}</span><span className="num shrink-0 text-muted">{nf(v * 100)}% of free speed</span></li>)}</ol></Section>}</>}
    <Section title="How far to trust this"><Note>This is a simulation, not live traffic. Streets, one-way rules and signals are mapped. Nobody publishes vehicle counts for these streets, so the mix follows Bengaluru’s registered vehicles, and the traffic is tuned towards the <a className="link" href={TOMTOM} target="_blank" rel="noreferrer">city speed TomTom measured for each hour in 2025</a>. How many are out at each hour follows <a className="link" href={COUNTS} target="_blank" rel="noreferrer">24-hour counts on nine Bengaluru roads</a>, made on a weekday for a 2015 study. Use it to see where queues form. Signal timings, parked cars, people crossing and turning bans are not in it, and a village will be freer than shown.</Note></Section>
  </>);
}
function SunTab() {
  const s = useParts(), f = s.site!.frame, dl = useMemo(() => daylight(s.day, f.lat, f.lon), [s.day, f]), y = s.day.slice(0, 4);
  return (<><Section title="Date"><input type="date" value={s.day} onChange={(e) => e.target.value && s.set({ day: e.target.value })} className="field" aria-label="Date" />
    <div className="mt-2 flex flex-wrap gap-1.5">{[["Today", new Date(Date.now() + 19800000).toISOString().slice(0, 10)], ["Longest day", `${y}-06-21`], ["Equinox", `${y}-03-20`], ["Shortest day", `${y}-12-21`]].map(([l, d]) => <button key={l} type="button" onClick={() => s.set({ day: d, ...(l === "Today" ? { minutes: nowMinutes() } : {}) })} className={`h-8 rounded-md border px-3 text-[13px] font-medium ${s.day === d ? "border-ink bg-ink text-bg" : "border-line text-muted hover:text-ink"}`}>{l}</button>)}</div></Section>
    <Section title="Daylight"><dl><Row k="Sunrise" v={clock(dl.rise)} /><Row k="Sunset" v={clock(dl.set)} /><Row k="Day length" v={`${Math.floor((dl.set - dl.rise) / 60)} h ${(dl.set - dl.rise) % 60} min`} /></dl></Section>
    <Section title="Show"><Switch label="Street lights" hint="They come on at dusk" on={s.extras.lamps} onChange={(v) => s.set({ extras: { ...s.extras, lamps: v } })} /><Switch label="Shadows" on={s.extras.shadows} onChange={(v) => s.set({ extras: { ...s.extras, shadows: v } })} /><Switch label="Sun path" hint="Red is June, yellow March, blue December" on={s.extras.sunpath} onChange={(v) => s.set({ extras: { ...s.extras, sunpath: v } })} /></Section>
    <Note>Shadows come from the building and tree heights in this site, so they are as accurate as those heights. Buildings outside the circle do not cast any.</Note></>);
}
function ExportTab() {
  const s = useParts(), [busy, setBusy] = useState(""), [err, setErr] = useState(""), n = `naksha-${slug(s.project?.name ?? s.site!.name)}`, x = { design: s.design, mass: s.mass, plan: s.plan };
  const go = async (id: string, f: () => void | Promise<void>) => { setBusy(id); setErr(""); try { await new Promise((r) => setTimeout(r, 30)); await f(); track("export", id); } catch (e) { setErr((e as Error).message); fault(e, "Export"); } setBusy(""); };
  const F: [string, string, string, () => void | Promise<void>][] = [
    ["png", "Picture", "The view on screen, PNG", async () => save(await s.scene!.png(), `${n}.png`)], ["svg", "Plan drawing", "To scale, SVG for Illustrator or Inkscape", () => save(svg(s.site!, x), `${n}.svg`, "image/svg+xml")], ["dxf", "CAD", "Layered 3D DXF in metres, for AutoCAD, Rhino, Revit", () => save(dxf(s.site!, x), `${n}.dxf`, "application/dxf")],
    ["glb", "3D model", "GLB, for Blender, SketchUp, Windows 3D Viewer", async () => save(await model("glb"), `${n}.glb`)], ["obj", "3D mesh", "OBJ, for almost any 3D program", async () => save(await model("obj"), `${n}.obj`)], ["stl", "3D print", "STL in metres. Scale and repair it in your slicer.", async () => save(await model("stl"), `${n}.stl`)], ["geojson", "Map data", "GeoJSON, for QGIS", () => save(geojson(s.site!, x), `${n}.geojson`, "application/geo+json")]];
  return (<><Section title="Download this site"><ul className="-mx-2">{F.map(([id, t, d, f]) => <li key={id}><button type="button" disabled={!!busy} onClick={() => void go(id, f)} className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2.5 text-left hover:bg-ink/5 disabled:opacity-50"><span><span className="block text-sm font-semibold">{t}</span><span className="block text-[13px] text-muted">{busy === id ? "Preparing…" : d}</span></span><Download size={16} className="shrink-0 text-muted" /></button></li>)}</ul>{err && <p role="alert" className="text-sm text-bad">{err}</p>}</Section><Note>Keep the credit “© OpenStreetMap contributors, Overture Maps” with anything you publish.</Note></>);
}

/** A closing panel stays mounted while it fades out, so it must cope with the site already being gone. */
const withSite = (C: () => React.ReactNode) => function SiteOnly() { return useStudio((s) => !!s.site) ? <C /> : null; };
const BODY = { layers: LayersTab, water: WaterTab, site: SiteTab, build: withSite(BuildTab), traffic: withSite(TrafficTab), sun: withSite(SunTab), export: withSite(ExportTab) };

export default function Panel() {
  const s = useParts(), tab = s.tab && (s.site || !TABS.find((t) => t.id === s.tab)?.site) ? s.tab : null; if (s.walking) return null;
  const B = tab ? BODY[tab] : null;
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 top-[5.25rem] z-20 flex flex-col-reverse gap-2 md:right-auto md:flex-row">
      <nav aria-label="Tools" className="sheet pointer-events-auto flex shrink-0 justify-around self-stretch p-1 md:flex-col md:justify-start md:self-start">
        {TABS.filter((t) => !t.site || s.site).map((t) => <button key={t.id} type="button" onClick={() => s.set({ tab: tab === t.id ? null : t.id })} aria-pressed={tab === t.id} className={`relative flex h-14 min-w-0 flex-1 flex-col md:min-w-[3.5rem] md:flex-none items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors ${tab === t.id ? "text-accent" : "text-muted hover:text-ink"}`}>{tab === t.id && <motion.span layoutId="tab" className="absolute inset-0 rounded-md bg-accent/10" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}<t.icon size={19} className="relative" /><span className="relative">{t.label}</span></button>)}
      </nav>
      <AnimatePresence mode="wait">{B && <motion.div key={tab} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.15 }} className="sheet thin-scroll pointer-events-auto max-h-[46dvh] w-full overflow-y-auto p-4 md:max-h-full md:w-[20.5rem] md:self-start"><B /></motion.div>}</AnimatePresence>
    </div>
  );
}
