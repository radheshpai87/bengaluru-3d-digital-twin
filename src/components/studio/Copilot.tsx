"use client";
import { ArrowUp, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TOOLS, type Message, type ToolName } from "@/lib/copilot";
import { busy, clock, roadsAt } from "@/lib/geo/hours";
import { findPlot } from "@/lib/geo/placement";
import { loadRisk, riskAt } from "@/lib/geo/risk";
import { inRegion } from "@/lib/region";
import { api, useStudio } from "@/lib/store";
import { useParts } from "@/lib/use-parts";
import { ANALYSIS, pick, SETS, type AnalysisKey, type SetKey } from "@/lib/three/layers";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), st = () => useStudio.getState();
async function run(name: string, raw: string): Promise<unknown> {
  const t = TOOLS[name as ToolName]; if (!t) return { error: "Unknown tool" };
  let a: unknown; try { a = JSON.parse(raw || "{}"); } catch { return { error: "Arguments are not valid JSON" }; }
  const p = t.p.safeParse(a); if (!p.success) return { error: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const v = p.data as Record<string, never>, s = st(), need = () => { if (!st().site) throw new Error("No site is open. Use open_site first."); return st().site!; };
  switch (name as ToolName) {
    case "search_place": return (await api<{ hits: unknown[] }>(`/api/search?deep=1&q=${encodeURIComponent(v.query)}`)).hits.slice(0, 6);
    case "open_site": { if (!inRegion(v.lon, v.lat)) return { error: "Outside Bengaluru Urban and Bengaluru North" }; const r = await s.openSite(v.lon, v.lat, v.radius, v.name); return r ? { opened: r.name, buildings: r.buildings.length } : { error: st().error }; }
    case "describe_site": { const m = need(), h = m.buildings.map((b) => b.h).sort((x, y) => x - y), k = await loadRisk().then((r) => riskAt(r, m.frame.lon, m.frame.lat)).catch(() => null); return { name: m.name, ward: m.ward, radius_m: m.radius, buildings: m.buildings.length, median_height_m: h[h.length >> 1], tallest_m: h[h.length - 1], heights_mapped: m.buildings.filter((b) => b.hs < 2).length, trees: m.trees.length, bus_stops: m.bus.length, metro_stations: m.stations.map((x) => x.name), ground_level_m: Math.round(m.elevation([0, 0])), open_patches: m.open.length, buildings_on_water_land: m.buildings.filter((b) => b.e).length, not_included: "people, heat, wind, sun, greenery, walking, shops and schools: call show_plate with that plate", waterlogging_percentile: k ? Math.round(k.score * 100) : "not covered" }; }
    case "find_plot": { const r = findPlot(need(), v.width_ft * 0.3048, v.depth_ft * 0.3048); if (!r) return { error: "No open ground in this site fits that plot beside a road" }; const c = s.place(r)!; await wait(50); st().scene?.focus(r[0], 110); return { placed: true, area_m2: Math.round(c.area), findings: c.findings.map((f) => `${f.level}: ${f.title}. ${f.detail}`), problems: st().mass?.problems }; }
    case "set_building": { if (!s.design) return { error: "No plot is placed. Use find_plot first." }; s.updateDesign({ ...(v.floors ? { floors: v.floors } : {}), ...(v.far ? { far: v.far } : {}), ...(v.road_width_m ? { roadWidth: v.road_width_m } : {}), ...(v.shape ? { shape: v.shape } : {}), ...(v.parking_under !== undefined ? { stilt: v.parking_under } : {}), ...(v.finish ? { finish: v.finish } : {}), ...(v.size_percent ? { size: v.size_percent / 100 } : {}), ...(v.wall_height_m !== undefined ? { wallHeight: v.wall_height_m } : {}), ...(v.gate_width_m ? { gateWidth: v.gate_width_m } : {}) }); const { mass: m, design: d, plan: q } = st(); return { shape: d!.shape, gate_to_street_m: q?.access ? Math.round(q.access.length) : "no clear way", main_road: q?.route ? `${q.route.road}, ${Math.round(q.route.length)} m` : "not inside this circle", parking_spaces_drawn: q?.bays.length, site_notes: q?.notes.map((n) => `${n.title}. ${n.detail}`), floors: d!.floors, height_m: m!.height, height_limit: m!.limit, floor_area_ratio: +m!.far.toFixed(2), entered_limit: m!.farLimit, built_up_m2: Math.round(m!.builtUp), problems: m!.problems }; }
    case "set_view": { need(); s.set({ extras: { ...s.extras, ...(v.shadows !== undefined ? { shadows: v.shadows } : {}), ...(v.sun_path !== undefined ? { sunpath: v.sun_path } : {}) }, ...(v.color ? { color: v.color } : {}), ...(v.exploded !== undefined ? { exploded: v.exploded, plate: null } : {}) }); if (v.walk === true) s.scene?.startWalk(); if (v.walk === false) s.scene?.stopWalk(); return { ok: true }; }
    case "show_plate": {
      need(); const k = v.plate as AnalysisKey | undefined, set = v.set as SetKey | undefined, plates = { ...(set ? pick(SETS[set].keys) : s.plates), ...(k ? { [k]: true } : {}) }; s.set({ exploded: true, plates, plate: null, picked: null, placing: null }); if (!k) return { shown: set ?? "current plates" };
      for (let i = 0; i < 60 && !st().info[k]; i++) await wait(200); st().set({ plate: k }); const r = st().info[k]; return r ? { plate: ANALYSIS[k].label, found: r.note ?? r.fact, legend: r.legend.map((x) => x[1]), source_and_limits: ANALYSIS[k].from } : { error: "Still being worked out" };
    }
    case "show_traffic": { need(); const m = v.hour === undefined ? s.minutes : Math.round(v.hour * 60), h = roadsAt(s.day, m), ok = () => Math.abs((st().trafficInfo?.stats.target ?? 0) - h.kmh) < 0.01; s.set({ exploded: false, plate: null, tab: "traffic", minutes: m, traffic: { ...s.traffic, on: v.on, rate: s.traffic.rate || 1 } }); if (!v.on) return { stopped: true }; for (let i = 0; i < 75 && !ok() && st().traffic.on; i++) await wait(200); const t = st().trafficInfo; return t && ok() ? { simulated: true, date: s.day, time: clock(m), how_busy: busy(h.share), vehicles: t.stats.vehicles, average_kmh_on_main_roads: +t.stats.kmh.toFixed(1), city_average_kmh_at_this_hour: +h.kmh.toFixed(1), percent_standing: Math.round(t.stats.jammed * 100), slowest_main_roads: t.worst.map(([n, x]) => `${n}: ${Math.round(x * 100)}% of free speed`), note: "Simulation tuned to TomTom's 2025 city average for this hour. Not live traffic, and not a count." } : { error: st().error ?? "Traffic did not start" }; }
    case "set_time": s.set({ ...(v.date ? { day: v.date } : {}), ...(v.hour !== undefined ? { minutes: Math.round(v.hour * 60) } : {}) }); return { date: st().day, minutes: st().minutes };
    case "show_water": if (s.site) s.closeSite(); s.set({ rain: v.rain_mm, tab: "water", layers: { ...s.layers, risk: v.map === "waterlogging", encroach: v.map === "encroachment", drains: true } }); return { shown: v.map, rain_mm: v.rain_mm };
    case "ward_risk": { const { meta: m } = await loadRisk(), q = (v.ward as string | undefined)?.toLowerCase(); return q ? m.wards.filter((w) => w.ward.toLowerCase().includes(q)).slice(0, 4) : { worst_by_waterlogging: [...m.wards].sort((x, y) => (y.waterlogging ?? 0) - (x.waterlogging ?? 0)).slice(0, 8), city_totals: m.totals }; }
  }
}
const DOING: Record<ToolName, string> = { search_place: "Looking it up", open_site: "Opening the site", describe_site: "Reading the site", find_plot: "Looking for open ground", set_building: "Changing the building", set_view: "Changing the view", show_plate: "Pulling the site apart", show_traffic: "Filling the streets", set_time: "Moving the sun", show_water: "Showing the water map", ward_risk: "Reading ward figures" };
const IDEAS = ["Open Vidhana Soudha and show its shadows at 5 pm", "Which wards collect the most water?", "Find room for a 30 by 40 plot near Yelahanka"];

export default function Copilot() {
  const s = useParts(), [log, setLog] = useState<Message[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(""), [err, setErr] = useState(""), end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [log, busy]);
  const send = async (q: string) => {
    q = q.trim(); if (!q || busy) return; setText(""); setErr(""); setBusy("Thinking"); let m: Message[] = [...log, { role: "user", content: q }]; setLog(m);
    try {
      for (let i = 0; i < 8; i++) {
        let w = m.slice(-30); while (w.length && w[0].role !== "user") w = w.slice(1);
        const { message: a } = await api<{ message: Extract<Message, { role: "assistant" }> }>("/api/ai", { json: { messages: w, site: st().site?.name ?? null } }); m = [...m, a]; setLog(m); if (!a.tool_calls?.length) break;
        for (const c of a.tool_calls) { setBusy(DOING[c.function.name as ToolName] ?? "Working"); let r: unknown; try { r = await run(c.function.name, c.function.arguments); } catch (e) { r = { error: (e as Error).message }; } m = [...m, { role: "tool", tool_call_id: c.id, content: JSON.stringify(r).slice(0, 6000) }]; } setLog(m); setBusy("Thinking");
      }
    } catch (e) { setErr((e as Error).message); } setBusy("");
  };
  return (
    <motion.aside initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.18 }} aria-label="Copilot" className="sheet absolute inset-x-3 bottom-20 z-40 flex h-[58dvh] flex-col md:inset-x-auto md:bottom-3 md:right-3 md:top-[5.25rem] md:h-auto md:w-[21rem]">
      <div className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="font-bold">Copilot</h2><button type="button" aria-label="Close copilot" onClick={() => s.set({ copilot: false })} className="text-muted hover:text-ink"><X size={18} /></button></div>
      <div className="thin-scroll flex-1 space-y-3 overflow-y-auto p-4 text-sm leading-relaxed" aria-live="polite">
        {!log.length && <><p className="text-muted">Ask for a place, a plot, a time of day or a ward. I work the map for you.</p><ul className="space-y-2">{IDEAS.map((i) => <li key={i}><button type="button" onClick={() => void send(i)} className="w-full rounded-md border border-line px-3 py-2 text-left hover:border-ink/40">{i}</button></li>)}</ul></>}
        {log.map((m, i) => m.role === "user" ? <p key={i} className="ml-8 w-fit justify-self-end rounded-md bg-ink px-3 py-2 text-bg">{m.content}</p> : m.role === "assistant" && m.content ? <p key={i} className="whitespace-pre-wrap">{m.content.replace(/\*\*/g, "").replace(/[\u202f\u2009\u00a0]/g, " ").replace(/\u2011/g, "-")}</p> : null)}
        {busy && <p className="animate-pulse text-muted">{busy}…</p>}{err && <p role="alert" className="text-bad">{err}</p>}<div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex gap-2 border-t border-line p-3"><input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label="Message" placeholder="Ask about Bengaluru" className="field" /><button aria-label="Send" disabled={!!busy || !text.trim()} className="btn-primary h-11 w-11 shrink-0 !px-0"><ArrowUp size={18} /></button></form>
    </motion.aside>
  );
}
