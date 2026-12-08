"use client";
import { create } from "zustand";
import { Frame, type Ring } from "./geo/geometry";
import { checkPlot, massing, type Massing, type Placement } from "./geo/placement";
import type { Building, SiteModel } from "./geo/site";
import { loadSite } from "./geo/tiles";
import { CITY_DEFAULT, type CityLayer } from "./map-style";
import type { ProjectState } from "./project";
import type { SiteScene, Extra, LayerKey, PlateInfo, PlateKey } from "./three/SiteScene";
import { LAYERS, pick, SETS, type AnalysisKey, type Layout } from "./three/layers";
import type { ColorMode } from "./three/palette";

export interface Design { ring: Ring; floors: number; floorHeight: number; roadWidth: number; far: number }
export type Placing = { kind: "rect"; w: number; d: number; angle: number } | { kind: "draw"; pts: Ring } | null;
export type Tab = "layers" | "water" | "site" | "build" | "sun" | "export";
export interface User { id: string; name: string; email: string | null }
export interface Picked { kind: "building"; name?: string; h: number; hs: number; e: number; use: string; useMapped: boolean; lon: number; lat: number; id: number; area?: number }

const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const nowMinutes = () => { const d = new Date(Date.now() + 330 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };

interface State {
  user: User | null | undefined; // undefined: not checked yet
  tab: Tab | null; layers: Record<CityLayer, boolean>; color: ColorMode; rain: number;
  choosing: boolean; radius: number;
  site: SiteModel | null; loading: string | null; error: string | null; scene: SiteScene | null;
  siteLayers: Record<LayerKey, boolean>; extras: Record<Extra, boolean>; exploded: boolean; walking: boolean;
  /** Analysis plates in the exploded view, what each one found, and the one being studied. */
  plates: Record<AnalysisKey, boolean>; info: Partial<Record<AnalysisKey, PlateInfo>>; plate: PlateKey | null; layout: Layout; spacing: number;
  day: string; minutes: number; picked: Picked | null;
  placing: Placing; preview: Placement | null; design: Design | null; placement: Placement | null; mass: Massing | null;
  project: { id: string; name: string } | null; copilot: boolean;
  set: (p: Partial<State>) => void;
  toggle: (k: CityLayer) => void;
  openSite: (lon: number, lat: number, radius: number, name: string) => Promise<SiteModel | null>;
  closeSite: () => void;
  pickBuilding: (b: Building | null) => void;
  place: (ring: Ring) => Placement | null;
  updateDesign: (p: Partial<Omit<Design, "ring">>) => void;
  clearDesign: () => void;
  snapshot: () => ProjectState | null;
  restore: (p: ProjectState) => Promise<void>;
}
let ctl: AbortController | null = null;
const DEFAULTS = { floors: 2, floorHeight: 3.2, roadWidth: 9, far: 1.75 };

export const useStudio = create<State>((set, get) => ({
  user: undefined, tab: "layers", layers: { ...CITY_DEFAULT }, color: "plain", rain: 60, choosing: false, radius: 350,
  site: null, loading: null, error: null, scene: null,
  siteLayers: Object.fromEntries(LAYERS.map((k) => [k, true])) as Record<LayerKey, boolean>,
  extras: { shadows: true, sunpath: false, contours: false, open: false, lost: false, windows: true }, exploded: false, walking: false, plates: pick(SETS.all.keys), info: {}, plate: null, layout: "tower", spacing: 1,
  day: today(), minutes: Math.min(1020, Math.max(480, nowMinutes())), picked: null,
  placing: null, preview: null, design: null, placement: null, mass: null, project: null, copilot: false,
  set: (p) => set(p),
  toggle: (k) => set((s) => ({ layers: { ...s.layers, [k]: !s.layers[k] } })),
  openSite: async (lon, lat, radius, name) => {
    ctl?.abort(); const c = (ctl = new AbortController());
    set({ loading: "Loading buildings, streets and trees", error: null, choosing: false, picked: null, placing: null, preview: null });
    try {
      const site = await loadSite(lon, lat, radius, name, c.signal);
      if (c.signal.aborted) return null;
      if (!site.buildings.length && !site.roads.length) throw new Error("Nothing is mapped here. Choose a spot inside Bengaluru Urban or Bengaluru North.");
      set({ site, loading: null, exploded: false, info: {}, plate: null, walking: false, design: null, placement: null, mass: null, project: null, tab: "site" });
      return site;
    } catch (e) {
      if (!c.signal.aborted) set({ loading: null, error: e instanceof Error ? e.message : "This site could not be loaded" });
      return null;
    }
  },
  closeSite: () => { ctl?.abort(); set({ site: null, scene: null, loading: null, exploded: false, info: {}, plate: null, walking: false, placing: null, preview: null, design: null, placement: null, mass: null, project: null, picked: null, tab: "layers" }); },
  pickBuilding: (b) => { const f = get().site?.frame; if (!b || !f) return set({ picked: null }); const [lon, lat] = f.to(b.at); set({ picked: { kind: "building", id: b.id, name: b.name, h: b.h, hs: b.hs, e: b.e, use: b.use, useMapped: b.useMapped, lon, lat } }); },
  place: (ring) => {
    const s = get().site; if (!s) return null;
    const placement = checkPlot(ring, s);
    if (!placement.allowed) { set({ preview: placement }); return placement; } // a blocked plot is never stored
    const design = { ...DEFAULTS, ...get().design, ring, roadWidth: placement.road ? Math.round(placement.road.w * 2) / 2 : DEFAULTS.roadWidth };
    set({ design, placement, mass: massing(ring, placement.road, design), placing: null, preview: null, tab: "build" });
    return placement;
  },
  updateDesign: (p) => { const { design: d, placement: q } = get(); if (d && q) { const design = { ...d, ...p }; set({ design, mass: massing(design.ring, q.road, design) }); } },
  clearDesign: () => set({ design: null, placement: null, mass: null, placing: null, preview: null }),
  snapshot: () => { const { site: s, design: d } = get(); if (!s) return null; return { site: { lon: s.frame.lon, lat: s.frame.lat, radius: s.radius, name: s.name }, design: d ? { corners: d.ring.map((p) => s.frame.to(p)), floors: d.floors, floorHeight: d.floorHeight, roadWidth: d.roadWidth, far: d.far } : null }; },
  restore: async (p) => {
    const s = await get().openSite(p.site.lon, p.site.lat, p.site.radius, p.site.name); if (!s || !p.design) return;
    const f = new Frame(p.site.lon, p.site.lat), { corners, ...rest } = p.design, r = get().place(corners.map(([x, y]) => f.from(x, y)));
    if (r?.allowed) get().updateDesign(rest); else set({ error: "The saved plot no longer passes the placement check, so it was not restored." });
  },
}));

/** The session ended somewhere else. Come back to the same site after signing in. */
export function signInAgain() { if (!location.pathname.startsWith("/studio")) return; const s = useStudio.getState().site, q = s ? `?${new URLSearchParams({ lon: s.frame.lon.toFixed(6), lat: s.frame.lat.toFixed(6), r: String(s.radius), name: s.name.slice(0, 80) })}` : ""; location.assign(`/login?next=${encodeURIComponent(`/studio${q}`)}`); }

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  let r: Response;
  try { r = await fetch(url, init?.json !== undefined ? { ...init, method: init.method ?? "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.json) } : init); }
  catch { throw new Error("No connection. Check your network and try again."); }
  if (r.status === 401 && !url.startsWith("/api/auth/login")) signInAgain();
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Something went wrong. Please try again.");
  return d as T;
}
