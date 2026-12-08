"use client";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, ImageSource, Map as MapGL } from "maplibre-gl";
import { Protocol } from "pmtiles";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/ui/theme";
import { Frame } from "@/lib/geo/geometry";
import { loadRisk, paintRisk } from "@/lib/geo/risk";
import { archive } from "@/lib/geo/range";
import { cityTiles, TERRAIN, TILES } from "@/lib/geo/tiles";
import { buildingColor, CITY_LAYERS, cityStyle, glass, overPhoto, RISK_LAYERS, type CityLayer } from "@/lib/map-style";
import { BOUNDS, CENTER, inRegion } from "@/lib/region";
import { useStudio } from "@/lib/store";
import { boot } from "@/lib/boot";
import { useParts } from "@/lib/use-parts";
import { CityDecks } from "@/lib/three/CityDecks";
import { CityTrees } from "@/lib/three/CityTrees";

let ready = false;
function setup() { if (ready) return; ready = true; maplibregl.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${process.env.MAPLIBRE}`); const p = new Protocol(); p.add(archive(TILES)); p.add(archive(TERRAIN)); maplibregl.addProtocol("pmtiles", p.tile); }
const circle = (lon: number, lat: number, r: number): GeoJSON.Feature => { const f = new Frame(lon, lat); return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [Array.from({ length: 73 }, (_, i) => f.to([Math.cos(i / 11.459) * r, Math.sin(i / 11.459) * r]))] } }; };
const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

export const cityMap: { current: MapGL | null } = { current: null };

export default function CityMap({ hidden }: { hidden: boolean }) {
  const el = useRef<HTMLDivElement>(null), theme = useTheme(), { layers, color, rain, choosing, radius, picked } = useParts(), [styleAt, setStyleAt] = useState(0), [problem, setProblem] = useState<string | null>(null);
  const first = useRef(true); useEffect(() => { if (problem) boot.done(); }, [problem]);

  useEffect(() => {
    setup(); let map: MapGL; const h = new URLSearchParams(location.search), lon = Number(h.get("lon")), lat = Number(h.get("lat")), here = inRegion(lon, lat);
    try {
      map = new maplibregl.Map({ container: el.current!, style: cityStyle(document.documentElement.dataset.theme === "dark" ? "dark" : "light", location.origin, useStudio.getState().color), center: here ? [lon, lat] : [CENTER.lon, CENTER.lat], zoom: here ? 15.6 : 14.6, pitch: 55, bearing: -18, minZoom: 8.8, maxZoom: 19.5, maxPitch: 72,
        maxBounds: [[BOUNDS.west - 0.12, BOUNDS.south - 0.12], [BOUNDS.east + 0.12, BOUNDS.north + 0.12]], attributionControl: { compact: true }, fadeDuration: 120, maxTileCacheSize: 120 });
    } catch { setProblem("This browser cannot show 3D maps. Turn on hardware acceleration, or try a current version of Chrome, Edge or Firefox."); return; }
    cityMap.current = map; map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right"); map.keyboard.enable();
    // The library gives up on a tile after one failure. Ask again, a little later each time, so a dropped connection leaves no hole.
    const lost = new Map<string, { source: string; at: { z: number; x: number; y: number } }>(); let again: ReturnType<typeof setTimeout> | undefined, tries = 0;
    const retry = () => { again = undefined; const l = [...lost.values()]; lost.clear(); if (cityMap.current === map) for (const id of new Set(l.map((t) => t.source))) if (map.getSource(id)) map.refreshTiles(id, l.filter((t) => t.source === id).map((t) => t.at)); };
    map.on("error", (e) => { const { tile, sourceId } = e as unknown as { tile?: { tileID?: { canonical: { z: number; x: number; y: number } } }; sourceId?: string }, at = tile?.tileID?.canonical; if (at && sourceId) { lost.set(`${sourceId}/${at.z}/${at.x}/${at.y}`, { source: sourceId, at: { z: at.z, x: at.x, y: at.y } }); again ??= setTimeout(retry, Math.min(20000, 2000 * 1.6 ** tries++)); } });
    map.on("idle", () => { if (!again) tries = 0; });
    map.on("error", (e) => { if (/bengaluru\.pmtiles|wrong magic|404/i.test(String(e.error?.message))) setProblem("The city data has not been built on this server yet. See “Build the city data” in the README."); });
    let trees: CityTrees | null = null, decks: CityDecks | null = null; const whole = () => { if (!trees?.ready() || !decks?.ready()) return; map.off("idle", whole); boot.done(); }; map.on("idle", whole); // streets, buildings and trees are all there
    map.on("style.load", () => {
      trees = new CityTrees(document.documentElement.dataset.theme === "dark" ? "dark" : "light", () => boot.get().up); decks = new CityDecks(document.documentElement.dataset.theme === "dark" ? "dark" : "light"); map.addLayer(decks, "bus"); map.addLayer(trees, "bus"); map.addSource("pick", { type: "geojson", data: EMPTY }); map.addLayer({ id: "pick-fill", type: "fill", source: "pick", paint: { "fill-color": "#e0457b", "fill-opacity": 0.14 } }); map.addLayer({ id: "pick-line", type: "line", source: "pick", paint: { "line-color": "#e0457b", "line-width": 2.5 } }); setStyleAt(Date.now());
    });
    const show = (p: maplibregl.LngLat) => (map.getSource("pick") as GeoJSONSource | undefined)?.setData(circle(p.lng, p.lat, useStudio.getState().radius));
    map.on("mousemove", (e) => { const s = useStudio.getState(); if (s.choosing) show(e.lngLat); });
    // Finding what is under the pointer is slow on a dense street, so it waits until both the pointer and the map rest.
    let rest: ReturnType<typeof setTimeout> | undefined; map.on("mousemove", (e) => { clearTimeout(rest); if (useStudio.getState().choosing) return; rest = setTimeout(() => { if (cityMap.current === map && !map.isMoving() && !useStudio.getState().site) map.getCanvas().style.cursor = map.getLayer("buildings") && map.queryRenderedFeatures(e.point, { layers: ["buildings"] }).length ? "pointer" : ""; }, 70); });
    map.on("click", (e) => {
      const s = useStudio.getState();
      if (s.choosing) { if (!inRegion(e.lngLat.lng, e.lngLat.lat)) return; show(e.lngLat); const w = map.queryRenderedFeatures(e.point, { layers: ["road", "green"].filter((l) => map.getLayer(l)) }).find((f) => f.properties.n); void s.openSite(e.lngLat.lng, e.lngLat.lat, s.radius, w?.properties.n ? `Near ${w.properties.n}` : "Selected site"); return; }
      const f = map.queryRenderedFeatures(e.point, { layers: ["buildings"].filter((l) => map.getLayer(l)) })[0];
      s.set({ picked: f ? { kind: "building", id: Number(f.id), name: f.properties.n, h: f.properties.h / 10, hs: f.properties.hs, e: f.properties.e, use: f.properties.u, useMapped: f.properties.um === 1, lon: e.lngLat.lng, lat: e.lngLat.lat } : null });
    });
    cityTiles().getHeader().catch(() => setProblem("The city data has not been built on this server yet. See “Build the city data” in the README."));
    return () => { clearTimeout(again); cityMap.current = null; map.remove(); };
  }, []);

  useEffect(() => { if (first.current) { first.current = false; return; } cityMap.current?.setStyle(cityStyle(theme, location.origin, useStudio.getState().color), { diff: false }); }, [theme]);
  // heat layers are painted in the browser so the rain slider can recolour them instantly
  useEffect(() => {
    const map = cityMap.current; if (!map || !styleAt || !(layers.risk || layers.encroach)) return; let on = true;
    loadRisk().then((r) => {
      if (!on || cityMap.current !== map) return; const [w, s, e, n] = r.meta.bounds, coordinates: [[number, number], [number, number], [number, number], [number, number]] = [[w, n], [e, n], [e, s], [w, s]];
      for (const l of RISK_LAYERS) { if (!layers[l.id]) continue; const url = paintRisk(r, l.id, rain), src = map.getSource(l.id) as ImageSource | undefined; if (src) src.updateImage({ url, coordinates }); else { map.addSource(l.id, { type: "image", url, coordinates }); map.addLayer(l, map.getLayer("buildings") ? "buildings" : undefined); } map.setLayoutProperty(l.id, "visibility", "visible"); }
    }).catch((e) => useStudio.getState().set({ error: e.message }));
    return () => { on = false; };
  }, [styleAt, layers, rain]);
  useEffect(() => { const map = cityMap.current; if (!map || !styleAt) return; for (const [k, v] of Object.entries(CITY_LAYERS)) for (const id of v.ids) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", layers[k as CityLayer] ? "visible" : "none"); }, [layers, styleAt]);
  useEffect(() => { const map = cityMap.current; if (!map || !styleAt || !map.getLayer("buildings")) return; map.setPaintProperty("buildings", "fill-extrusion-color", ["case", ["boolean", ["feature-state", "on"], false], "#e0457b", buildingColor(color, theme)]); for (const [id, k, v] of overPhoto(layers.satellite, theme, color, map.getPitch())) if (map.getLayer(id)) map.setPaintProperty(id, k as never, v as never); if (!layers.satellite) return; let was = -9; const f = () => { const p = map.getPitch(); if (Math.abs(p - was) > 2 && map.getLayer("buildings")) { was = p; map.setPaintProperty("buildings", "fill-extrusion-opacity", glass(p, color)); } }; map.on("pitch", f); map.on("pitchend", f); return () => { map.off("pitch", f); map.off("pitchend", f); }; }, [color, styleAt, theme, layers.satellite]);
  useEffect(() => { const map = cityMap.current; if (!map || !styleAt || !picked || hidden) return; const f = { source: "city", sourceLayer: "buildings", id: picked.id }; map.setFeatureState(f, { on: true }); return () => { if (cityMap.current === map && map.getSource("city")) map.setFeatureState(f, { on: false }); }; }, [picked, styleAt, hidden]);
  useEffect(() => { const map = cityMap.current; if (!map || !styleAt) return; map.getCanvas().style.cursor = choosing ? "crosshair" : ""; const s = map.getSource("pick") as GeoJSONSource | undefined; if (choosing) { const c = map.getCenter(); s?.setData(circle(c.lng, c.lat, radius)); } else s?.setData(EMPTY); }, [choosing, radius, styleAt]);

  return (
    <div className={`absolute inset-0 transition-opacity duration-500 ${hidden ? "pointer-events-none opacity-0" : ""}`} aria-hidden={hidden}>
      <div ref={el} className="h-full w-full" role="application" aria-label="3D map of Bengaluru" />
      {problem && <div className="absolute inset-0 grid place-items-center bg-bg p-6 text-center"><p className="max-w-md text-balance text-lg">{problem}</p></div>}
    </div>
  );
}
