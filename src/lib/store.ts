"use client";
import { create } from "zustand";
import { Frame, type Ring } from "./geo/geometry";
import { checkPlot, massing, type Massing, type Placement } from "./geo/placement";
import { KINDS, type KindId } from "./geo/kinds";
import type { Form } from "./geo/shapes";
import { sitePlan, type Boundary, type SitePlan } from "./geo/siteplan";
import type { Building, SiteModel } from "./geo/site";
import { loadSite } from "./geo/tiles";
import { CITY_DEFAULT, type CityLayer } from "./map-style";
import type { Finish, ProjectState } from "./project";
import type { TrafficInfo } from "./three/cars";
import type { SiteScene, Extra, LayerKey, PlateInfo, PlateKey } from "./three/SiteScene";
import { LAYERS, pick, SETS, type AnalysisKey, type Layout } from "./three/layers";
import type { ColorMode } from "./three/palette";

export interface Design extends Form, Boundary { ring: Ring; floorHeight: number; roadWidth: number; far: number; finish: Finish; kind: KindId; across: number; deep: number; gap: number; basements: number; /** Built-up size of one home, in square metres. */ home: number }
export type Placing = { kind: "rect"; w: number; d: number; angle: number } | { kind: "draw"; pts: Ring } | null;
export type Tab = "traffic" | "layers" | "water" | "site" | "build" | "sun" | "export";
export interface User { name: string; email: string | null; admin?: boolean }
export interface Picked { kind: "building"; name?: string; h: number; hs: number; e: number; use: string; useMapped: boolean; lon: number; lat: number; id: number; area?: number }

/** Shown from the moment the data is in until the first picture is ready. */
export const DRAWING = "Drawing the model";
export const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const nowMinutes = () => { const d = new Date(Date.now() + 330 * 60000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };

interface State {
  user: User | null | undefined; // undefined: not checked yet
  tab: Tab | null; layers: Record<CityLayer, boolean>; color: ColorMode; rain: number;
  choosing: boolean; radius: number;
  site: SiteModel | null; loading: string | null; error: string | null; scene: SiteScene | null;
  siteLayers: Record<LayerKey, boolean>; extras: Record<Extra, boolean>; exploded: boolean; walking: boolean;
  /** Analysis plates in the exploded view, what each one found, and the one being studied. */
  plates: Record<AnalysisKey, boolean>; info: Partial<Record<AnalysisKey, PlateInfo>>; plate: PlateKey | null; layout: Layout; spacing: number; sewers: boolean;
  /** Simulated traffic: running, which hour, how fast time passes (0 is paused), streets coloured by speed, and the latest figures. */
  traffic: { on: boolean; rate: number; flow: boolean }; trafficInfo: TrafficInfo | null;
  day: string; minutes: number; picked: Picked | null;
  /** The kind of building the next plot is for. */ wants: KindId; chooseKind: (k: KindId) => void; placing: Placing; preview: Placement | null; design: Design | null; placement: Placement | null; mass: Massing | null; plan: SitePlan | null;
  project: { id: string; name: string } | null; copilot: boolean; /** Basement floor being looked into, counted from 1, or null for the view from outside. */ look: number | null;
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
const DEFAULTS = { floors: 2, floorHeight: 3.2, roadWidth: 9, far: 1.75, shape: "block" as const, size: 1, wing: 0.32, turn: 0, stilt: false, finish: "plaster" as const, kind: "house" as KindId, across: 1, deep: 1, gap: 6, basements: 0, home: 100, wallHeight: 1.5, gateEdge: -1, gateAt: -1, gateWidth: 3.5 };
/** The building and everything around it, worked out together so they always agree. */
const work = (design: Design, placement: Placement, site: SiteModel) => { const mass = massing(design.ring, placement.road, design); return { design, mass, plan: sitePlan(design.ring, mass.parts, mass.frontEdge, site, design, mass.envelope) }; };

export const useStudio = create<State>((set, get) => ({
  user: undefined, tab: "layers", layers: { ...CITY_DEFAULT }, color: "plain", rain: 60, choosing: false, radius: 350,
  site: null, loading: null, error: null, scene: null,
  siteLayers: Object.fromEntries(LAYERS.map((k) => [k, true])) as Record<LayerKey, boolean>,
  extras: { shadows: true, sunpath: false, contours: false, open: false, lost: false, windows: true, lamps: true }, exploded: false, walking: false, plates: pick(SETS.all.keys), info: {}, plate: null, layout: "tower", spacing: 1, sewers: false, traffic: { on: false, rate: 1, flow: true }, trafficInfo: null,
  day: today(), minutes: Math.min(1020, Math.max(480, nowMinutes())), picked: null,
  wants: "house", placing: null, preview: null, design: null, placement: null, mass: null, plan: null, project: null, copilot: false, look: null,
  chooseKind: (k) => { set({ wants: k }); if (get().design) get().updateDesign({ ...KINDS[k].set, kind: k, turn: 0, gateAt: -1 }); },
  set: (p) => set(p),
  toggle: (k) => set((s) => ({ layers: { ...s.layers, [k]: !s.layers[k] } })),
  openSite: async (lon, lat, radius, name) => {
    ctl?.abort(); const c = (ctl = new AbortController());
    set({ loading: "Loading buildings, streets and trees", error: null, choosing: false, picked: null, placing: null, preview: null });
    try {
      const site = await loadSite(lon, lat, radius, name, c.signal);
      if (c.signal.aborted) return null;
      if (!site.buildings.length && !site.roads.length) throw new Error("Nothing is mapped here. Choose a spot inside Bengaluru Urban or Bengaluru North.");
      set({ site, loading: DRAWING, exploded: false, info: {}, traffic: { ...get().traffic, on: false }, trafficInfo: null, plate: null, look: null, walking: false, design: null, placement: null, mass: null, plan: null, project: null, tab: "site" });
      return site;
    } catch (e) {
      if (!c.signal.aborted) set({ loading: null, error: e instanceof Error ? e.message : "This site could not be loaded" });
      return null;
    }
  },
  closeSite: () => { ctl?.abort(); set({ site: null, scene: null, loading: null, exploded: false, info: {}, traffic: { ...get().traffic, on: false }, trafficInfo: null, plate: null, look: null, walking: false, placing: null, preview: null, design: null, placement: null, mass: null, plan: null, project: null, picked: null, tab: "layers" }); },
  pickBuilding: (b) => { const f = get().site?.frame; if (!b || !f) return set({ picked: null }); const [lon, lat] = f.to(b.at); set({ picked: { kind: "building", id: b.id, name: b.name, h: b.h, hs: b.hs, e: b.e, use: b.use, useMapped: b.useMapped, lon, lat } }); },
  place: (ring) => {
    const s = get().site; if (!s) return null;
    const placement = checkPlot(ring, s);
    if (!placement.allowed) { set({ preview: placement }); return placement; } // a blocked plot is never stored
    const k = get().wants, design: Design = { ...DEFAULTS, ...KINDS[k].set, kind: k, ...get().design, gateEdge: -1, gateAt: -1, ring, roadWidth: placement.road ? Math.round(placement.road.w * 2) / 2 : DEFAULTS.roadWidth };
    set({ ...work(design, placement, s), placement, placing: null, preview: null, tab: "build" });
    return placement;
  },
  updateDesign: (p) => { const { design: d, placement: q, site: s } = get(); if (d && q && s) { const w = work({ ...d, ...p }, q, s), l = get().look; set({ ...w, look: l && w.plan.under ? Math.min(l, w.plan.under.levels) : null }); } },
  clearDesign: () => set({ look: null, design: null, placement: null, mass: null, plan: null, placing: null, preview: null }),
  snapshot: () => { const { site: s, design: d } = get(); if (!s) return null; return { site: { lon: s.frame.lon, lat: s.frame.lat, radius: s.radius, name: s.name }, design: d ? (({ ring, ...rest }) => ({ corners: ring.map((p) => s.frame.to(p)), ...rest }))(d) : null }; },
  restore: async (p) => {
    if (!p.site) return get().closeSite();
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
