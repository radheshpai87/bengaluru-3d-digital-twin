"use client";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/ui/theme";
import { rectangle, type P, type Ring } from "@/lib/geo/geometry";
import { clock } from "@/lib/geo/hours";
import { kindOf } from "@/lib/geo/kinds";
import { checkPlot } from "@/lib/geo/placement";
import { DRAWING, useStudio } from "@/lib/store";
import { useParts } from "@/lib/use-parts";
import { useBeside } from "./Panel";
import { SiteScene, type Extra, type Label, type LayerKey, type PlateKey } from "@/lib/three/SiteScene";

/** The 3D site. React owns the settings; SiteScene owns the pixels. */
export default function SiteView() {
  const el = useRef<HTMLDivElement>(null), tags = useRef<HTMLDivElement>(null), nodes = useRef(new Map<string, HTMLDivElement>()), cursor = useRef<P | null>(null);
  const theme = useTheme(), beside = useBeside(), s = useParts(), { site, scene } = s, [shown, setShown] = useState(false);

  useEffect(() => {
    if (!site) return; const st = useStudio.getState();
    const draw = (l: Label[]) => { for (const x of l) { let n = nodes.current.get(x.key); if (!n) { n = document.createElement("div"); n.className = x.kind === "layer" || x.kind === "under" ? "absolute left-0 top-0 whitespace-nowrap rounded-[3px] bg-ink px-2 font-display text-[11px] font-semibold leading-[17px] text-bg transition-opacity duration-300" : "absolute left-0 top-0 whitespace-nowrap rounded-full border border-line bg-panel px-2.5 py-0.5 text-xs font-semibold shadow-sheet transition-opacity"; n.textContent = x.text; if (x.kind !== "layer" && x.kind !== "under") n.translate = false; /* names from the map stay as they are */ if (x.kind === "layer" || x.kind === "under") n.addEventListener("click", () => useStudio.getState().set({ plate: x.key as PlateKey, picked: null })); tags.current?.appendChild(n); nodes.current.set(x.key, n); } n.style.opacity = x.visible ? "1" : "0"; if (x.kind === "layer" || x.kind === "under") { n.style.pointerEvents = x.visible ? "auto" : "none"; n.style.cursor = "pointer"; } n.style.transform = `translate(${x.x}px,${x.y}px) translate(${x.kind === "under" ? "-50%,-35%" : x.kind !== "layer" ? "-50%,-100%" : x.x > innerWidth - 120 ? "-100%,-50%" : "14px,-50%"})`; } };
    const pointer = (p: P | null, click: boolean) => {
      const q = useStudio.getState(), pl = q.placing, sc = q.scene; if (!pl || !sc || !q.site) return; cursor.current = p ?? cursor.current; if (!p) return;
      if (pl.kind === "rect") { const r = rectangle(p, pl.w, pl.d, pl.angle), c = checkPlot(r, q.site); sc.preview(r, c.allowed); q.set({ preview: c }); if (click && q.place(r)?.allowed) sc.preview(null, true); return; }
      if (click) { const near = pl.pts.length > 2 && Math.hypot(p[0] - pl.pts[0][0], p[1] - pl.pts[0][1]) < 3; if (near) { if (q.place(pl.pts)?.allowed) sc.preview(null, true); return; } if (pl.pts.length < 24) q.set({ placing: { kind: "draw", pts: [...pl.pts, p] } }); }
      const pts: Ring = [...(useStudio.getState().placing as { pts: Ring }).pts, ...(click ? [] : [p])], c = pts.length > 2 ? checkPlot(pts, q.site) : null; sc.preview(pts, c?.allowed ?? true); q.set({ preview: c });
    };
    let sc: SiteScene;
    try { sc = new SiteScene(el.current!, site, document.documentElement.dataset.theme === "dark" ? "dark" : "light", { pick: st.pickBuilding, labels: draw, walk: (w) => useStudio.getState().set({ walking: w }), ground: pointer, plate: (k) => useStudio.getState().set({ plate: k, picked: null }), info: (k, i) => { const q = useStudio.getState(); q.set({ info: { ...q.info, [k]: i } }); }, shown: () => { setShown(true); if (useStudio.getState().loading === DRAWING) useStudio.getState().set({ loading: null }); }, traffic: (i, e) => { const q = useStudio.getState(); if (e) q.set({ trafficInfo: null, ...(q.traffic.on ? { error: e, traffic: { ...q.traffic, on: false } } : {}) }); else q.set({ trafficInfo: i }); } }); }
    catch { st.set({ error: "The 3D view could not start. Your browser may have graphics acceleration turned off." }); st.closeSite(); return; }
    st.set({ scene: sc }); Object.assign(window, { __scene: sc, __ring: () => useStudio.getState().design?.ring }); /* both read by scripts/shots.mjs */ const map = nodes.current;
    return () => { setShown(false); sc.dispose(); map.forEach((n) => n.remove()); map.clear(); };
  }, [site]);

  useEffect(() => { scene?.setTheme(theme); }, [scene, theme]);
  useEffect(() => { scene?.colorBuildings(s.color); }, [scene, s.color]);
  useEffect(() => { if (scene) for (const k in s.siteLayers) scene.setLayer(k as LayerKey, s.siteLayers[k as LayerKey]); }, [scene, s.siteLayers]);
  useEffect(() => { if (scene) for (const k in s.extras) scene.setExtra(k as Extra, s.extras[k as Extra]); }, [scene, s.extras]);
  useEffect(() => { scene?.setTime(s.day, s.minutes); }, [scene, s.day, s.minutes, s.extras.sunpath]);
  useEffect(() => { scene?.setSettings({ day: s.day, minutes: s.minutes, rain: s.rain, sewers: s.sewers, hour: clock(Math.floor(s.minutes / 60) * 60).replace(":00", "") }); }, [scene, s.day, s.minutes, s.rain, s.sewers]);
  useEffect(() => { scene?.setTraffic(s.traffic); }, [scene, s.traffic]);
  useEffect(() => { scene?.setLayout(s.layout, s.spacing); }, [scene, s.layout, s.spacing]);
  useEffect(() => { scene?.setPlates(s.plates); }, [scene, s.plates]);
  useEffect(() => { scene?.select(s.picked?.id ?? null); }, [scene, s.picked]);
  useEffect(() => { scene?.setDesign(s.design && s.mass && s.plan ? { ...s.design, look: kindOf(s.design.kind).look, mass: s.mass, plan: s.plan } : null); }, [scene, s.design, s.mass, s.plan]);
  useEffect(() => { scene?.lookUnder(s.exploded || s.walking ? null : s.look); }, [scene, s.look, s.exploded, s.walking]);
  useEffect(() => { if (!scene) return; scene.picking = !s.placing; scene.renderer.domElement.style.cursor = s.placing ? "crosshair" : ""; if (!s.placing) scene.preview(null, true); }, [scene, s.placing]);
  useEffect(() => { const f = () => scene?.setInsets(innerWidth >= 768 ? (s.tab ? 414 : 80) : 0, innerWidth >= 768 ? 60 : s.plate ? 250 : s.exploded ? -140 : -90, innerWidth >= 1100 && s.copilot ? 348 : innerWidth >= 1100 && s.plate ? 300 : beside ? 324 : innerWidth < 768 && s.exploded && !s.plate && s.layout === "tower" ? 100 : 0); f(); addEventListener("resize", f); return () => removeEventListener("resize", f); }, [scene, s.tab, s.copilot, s.plate, s.exploded, s.layout, beside]);
  const exploded = s.exploded, was = useRef(false);
  useEffect(() => { if (scene && exploded !== was.current) { was.current = exploded; scene.setExplode(exploded); } }, [scene, exploded]);
  useEffect(() => { was.current = false; }, [site]);
  useEffect(() => { scene?.study(s.plate); }, [scene, s.plate]);
  // R turns the plot while placing, Escape cancels
  useEffect(() => {
    if (!s.placing) return; const k = (e: KeyboardEvent) => { const q = useStudio.getState(); if ((e.target as HTMLElement).closest("input,textarea")) return; if (e.key === "Escape") q.set({ placing: null, preview: null }); if (e.key.toLowerCase() === "r" && q.placing?.kind === "rect" && q.site) { const placing = { ...q.placing, angle: q.placing.angle + (e.shiftKey ? -1 : 1) * (Math.PI / 36) }; q.set({ placing }); if (cursor.current) { const r = rectangle(cursor.current, placing.w, placing.d, placing.angle), c = checkPlot(r, q.site); q.scene?.preview(r, c.allowed); q.set({ preview: c }); } } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [s.placing]);

  return (
    <div className={`absolute inset-0 bg-bg transition-opacity duration-700 ${shown ? "" : "opacity-0"}`}>
      <div ref={el} className="h-full w-full" role="application" aria-label={`3D model of ${site?.name ?? "the site"}`} />
      <div ref={tags} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />
    </div>
  );
}
