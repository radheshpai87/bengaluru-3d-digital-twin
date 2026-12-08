import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { FLAG } from "./geo/site";
import { FLAG_COLORS, GREEN, HEIGHT_RAMP, HEIGHT_STOPS, SOURCE_COLORS, USE, type ColorMode, type Theme } from "./three/palette";

export const CITY_LAYERS = {
  buildings: { label: "Buildings", ids: ["buildings"] },
  roads: { label: "Roads", ids: ["road-path", "road-case", "road", "rail", "road-name", "road-glow"] },
  transit: { label: "Metro and flyovers", ids: ["metro-ug", "metro-case", "metro", "metro-soon", "decks", "stations", "station-name"] },
  trees: { label: "Trees", ids: ["trees-3d"] },
  green: { label: "Parks and land use", ids: ["green", "green-name"] },
  water: { label: "Lakes", ids: ["water", "water-name"] },
  drains: { label: "Stormwater drains", ids: ["drains"] },
  lost: { label: "Lost lakes", ids: ["lost", "lost-line", "lost-name"] },
  wards: { label: "Wards", ids: ["wards", "ward-name"] },
  open: { label: "Open ground", ids: ["open"] },
  contours: { label: "Contours", ids: ["contours", "contour-name"] },
  relief: { label: "Relief shading", ids: ["relief"] },
  bus: { label: "Bus stops", ids: ["bus"] },
  places: { label: "Places", ids: ["places"] },
  risk: { label: "Waterlogging map", ids: ["risk"] },
  encroach: { label: "Encroachment heatmap", ids: ["encroach"] },
  satellite: { label: "Satellite image", ids: ["satellite"] },
} as const;
export type CityLayer = keyof typeof CITY_LAYERS;
export const CITY_DEFAULT: Record<CityLayer, boolean> = { buildings: true, roads: true, transit: true, trees: true, green: true, water: true, drains: false, lost: false, wards: false, open: false, contours: false, relief: true, bus: false, places: false, risk: false, encroach: false, satellite: false };

/** Start these hidden, so nothing is downloaded for a layer nobody asked for. */
const OFF = new Set<string>(Object.entries(CITY_LAYERS).flatMap(([k, v]) => (CITY_DEFAULT[k as CityLayer] ? [] : [...v.ids])));

const PAL = {
  light: { out: "#dfe4dc", land: "#eef0e9", water: "#8fbfcb", waterText: "#1c5f74", road: "#ffffff", casing: "#cfd4cc", major: "#fbe3c0", majorCase: "#d9bd90", path: "#d8d3c4", rail: "#8c8f8a", text: "#26352d", halo: "#f7f9f4", ward: "#6f7f76", base: "#f7f5ef", top: "#e2dccf" },
  dark: { out: "#0e1714", land: "#1b2923", water: "#1f5a6e", waterText: "#9bd3e2", road: "#50625a", casing: "#17221d", major: "#c19a5c", majorCase: "#3a3424", path: "#34453d", rail: "#6d7973", text: "#e3ece6", halo: "#131f1a", ward: "#a3b5ab", base: "#83968d", top: "#c6d4cc" },
} as const;

export function buildingColor(mode: ColorMode, theme: Theme): ExpressionSpecification {
  const p = PAL[theme], h: ExpressionSpecification = ["/", ["get", "h"], 10], bit = (b: number): ExpressionSpecification => ["==", ["%", ["floor", ["/", ["get", "e"], b]], 2], 1];
  if (mode === "height") return ["interpolate", ["linear"], h, ...HEIGHT_STOPS.flatMap((s, i) => [s, HEIGHT_RAMP[i]])] as unknown as ExpressionSpecification;
  if (mode === "use") return ["match", ["get", "u"], ...Object.entries(USE).filter(([k]) => k !== "unknown").flatMap(([k, v]) => [k, v.color]), USE.unknown.color] as unknown as ExpressionSpecification;
  if (mode === "source") return ["match", ["get", "hs"], 0, SOURCE_COLORS[0], 1, SOURCE_COLORS[1], 2, SOURCE_COLORS[2], SOURCE_COLORS[3]];
  if (mode === "flags") return ["case", bit(FLAG.lake), FLAG_COLORS.lake, bit(FLAG.overDrain), FLAG_COLORS.overDrain, bit(FLAG.drainBuffer), FLAG_COLORS.drainBuffer, bit(FLAG.lostLake), FLAG_COLORS.lostLake, theme === "dark" ? "#3d4c45" : FLAG_COLORS.none];
  return ["interpolate", ["linear"], h, 3, p.base, 60, p.top];
}

export function cityStyle(theme: Theme, origin: string, mode: ColorMode): StyleSpecification {
  const p = PAL[theme], L: LayerSpecification[] = [], w = (a: number, b: number, c: number, d: number): ExpressionSpecification => ["interpolate", ["exponential", 1.6], ["zoom"], 9, a, 12, b, 15, c, 19, d];
  const src = { source: "city" } as const, bold = ["Noto Sans Bold"], reg = ["Noto Sans Regular"], text = { "text-color": p.text, "text-halo-color": p.halo, "text-halo-width": 1.4 };
  const major: ExpressionSpecification = ["match", ["get", "c"], ["motorway", "trunk", "primary"], true, false], foot = ["footway", "path", "steps", "track", "cycleway", "pedestrian", "bridleway"];
  const isRoad: ExpressionSpecification = ["all", ["!", ["in", ["get", "c"], ["literal", [...foot, "standard_gauge"]]]], ["==", ["get", "tn"], 0]];
  // real width in pixels once close enough, never thinner than a readable line
  const real = (extra: number): ExpressionSpecification => ["interpolate", ["exponential", 2], ["zoom"], 9, ["case", major, 0.8 + extra, 0.2], 13, ["case", major, 3 + extra, ["==", ["get", "c"], "secondary"], 2 + extra, 0.8 + extra], 15, ["+", extra, ["*", ["get", "w"], 0.43]], 20, ["+", extra, ["*", ["get", "w"], 13.7]]];
  L.push(
    { id: "bg", type: "background", paint: { "background-color": p.out } },
    { id: "land", type: "fill", ...src, "source-layer": "districts", paint: { "fill-color": p.land } },
    { id: "green", type: "fill", ...src, "source-layer": "ground", filter: ["!=", ["get", "k"], "water"], paint: { "fill-color": ["match", ["get", "k"], ...Object.entries(GREEN[theme]).flat(), p.land] as unknown as ExpressionSpecification, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.6, 13, 1] } },
    { id: "relief", type: "hillshade", source: "dem", paint: { "hillshade-exaggeration": theme === "dark" ? 0.5 : 0.32, "hillshade-shadow-color": theme === "dark" ? "#000000" : "#5b6d60", "hillshade-highlight-color": theme === "dark" ? "#2b3d35" : "#ffffff", "hillshade-accent-color": p.out } },
    { id: "satellite", type: "raster", source: "esri", paint: { "raster-saturation": -0.08 } },
    { id: "water", type: "fill", ...src, "source-layer": "ground", filter: ["==", ["get", "k"], "water"], paint: { "fill-color": p.water } },
    { id: "lost", type: "fill", ...src, "source-layer": "lakes_lost", paint: { "fill-color": FLAG_COLORS.lostLake, "fill-opacity": 0.3 } },
    { id: "lost-line", type: "line", ...src, "source-layer": "lakes_lost", paint: { "line-color": FLAG_COLORS.lostLake, "line-width": 1.5, "line-dasharray": [3, 2] } },
    { id: "open", type: "fill", ...src, "source-layer": "openland", minzoom: 12, paint: { "fill-color": "#1fae74", "fill-opacity": 0.42 } },
    { id: "contours", type: "line", ...src, "source-layer": "contours", minzoom: 12, paint: { "line-color": "#b5713a", "line-width": ["case", ["==", ["%", ["get", "e"], 20], 0], 1.1, 0.5], "line-opacity": 0.7 } },
    { id: "drains", type: "line", ...src, "source-layer": "drains", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": theme === "dark" ? "#39a3bd" : "#1c7f9a", "line-width": ["interpolate", ["linear"], ["zoom"], 10, ["case", ["==", ["get", "k"], "primary"], 1.4, 0.6], 16, ["case", ["==", ["get", "k"], "primary"], 5, 2.6]] } },
    { id: "wards", type: "line", ...src, "source-layer": "wards", paint: { "line-color": p.ward, "line-width": w(0.4, 0.8, 1.6, 2), "line-dasharray": [4, 2] } },
    { id: "road-path", type: "line", ...src, "source-layer": "roads", minzoom: 14.5, filter: ["in", ["get", "c"], ["literal", foot]], paint: { "line-color": p.path, "line-width": w(0.2, 0.4, 0.9, 12) } },
    // street light on the main roads at night: a wide, soft band under the road itself
    ...(theme === "dark" ? [{ id: "road-glow", type: "line" as const, ...src, "source-layer": "roads", minzoom: 11, filter: major, layout: { "line-cap": "round" as const, "line-join": "round" as const }, paint: { "line-color": "#f0ae55", "line-opacity": 0.3, "line-blur": ["interpolate", ["exponential", 1.6], ["zoom"], 11, 3, 18, 60], "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 11, 5, 18, 110] } } as unknown as LayerSpecification] : []),
    { id: "road-case", type: "line", ...src, "source-layer": "roads", minzoom: 12.5, filter: isRoad, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["case", major, p.majorCase, p.casing], "line-width": real(1.4) } },
    { id: "road", type: "line", ...src, "source-layer": "roads", filter: isRoad, layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["get", "w"] }, paint: { "line-color": ["case", major, p.major, p.road], "line-width": real(0) } },
    { id: "rail", type: "line", ...src, "source-layer": "roads", filter: ["all", ["==", ["get", "c"], "standard_gauge"], ["==", ["get", "tn"], 0]], paint: { "line-color": p.rail, "line-width": w(0.5, 1, 2, 10), "line-dasharray": [4, 1.2] } },
    { id: "metro-ug", type: "line", ...src, "source-layer": "metro", filter: ["all", ["==", ["get", "u"], 1], ["==", ["get", "b"], 0]], paint: { "line-color": ["get", "c"], "line-width": w(1.2, 2, 3.5, 8), "line-dasharray": [1.5, 1], "line-opacity": 0.85 } },
    { id: "metro-soon", type: "line", ...src, "source-layer": "metro", filter: [">", ["get", "b"], 0], paint: { "line-color": ["get", "c"], "line-width": w(0.8, 1.4, 2, 4), "line-dasharray": [2, 2.5], "line-opacity": 0.65 } },
    { id: "metro-case", type: "line", ...src, "source-layer": "metro", filter: ["all", ["==", ["get", "u"], 0], ["==", ["get", "b"], 0]], layout: { "line-cap": "round" }, paint: { "line-color": p.halo, "line-width": w(2.6, 5, 7, 12), "line-opacity": ["interpolate", ["linear"], ["zoom"], 14, 1, 15, 0] } },
    { id: "metro", type: "line", ...src, "source-layer": "metro", filter: ["all", ["==", ["get", "u"], 0], ["==", ["get", "b"], 0]], layout: { "line-cap": "round" }, paint: { "line-color": ["get", "c"], "line-width": w(1.5, 3, 4, 6), "line-opacity": ["interpolate", ["linear"], ["zoom"], 14.5, 1, 15.5, 0.25] } },
    { id: "risk", type: "raster", source: "risk", paint: { "raster-opacity": 0.72, "raster-fade-duration": 0 } },
    { id: "encroach", type: "raster", source: "encroach", paint: { "raster-opacity": 0.78, "raster-fade-duration": 0 } },
    { id: "buildings", type: "fill-extrusion", ...src, "source-layer": "buildings", minzoom: 13, paint: { "fill-extrusion-color": ["case", ["boolean", ["feature-state", "on"], false], "#e0457b", buildingColor(mode, theme)], "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 13, 0, 13.6, ["/", ["get", "h"], 10]], "fill-extrusion-opacity": 0.96, "fill-extrusion-vertical-gradient": true } },
    { id: "bus", type: "circle", ...src, "source-layer": "bus", minzoom: 14, paint: { "circle-radius": w(1, 1.5, 3, 6), "circle-color": "#1c6a82", "circle-stroke-color": p.halo, "circle-stroke-width": 1 } },
    { id: "stations", type: "circle", ...src, "source-layer": "stations", minzoom: 10, paint: { "circle-radius": w(1.4, 3, 5, 8), "circle-color": p.halo, "circle-stroke-color": p.text, "circle-stroke-width": w(0.8, 1.6, 2, 3) } },
    { id: "road-name", type: "symbol", ...src, "source-layer": "roads", minzoom: 13, filter: ["all", ["has", "n"], isRoad], layout: { "symbol-placement": "line", "text-field": ["get", "n"], "text-font": reg, "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 17, 13], "symbol-spacing": 420 }, paint: { ...text, "text-opacity": 0.85 } },
    { id: "contour-name", type: "symbol", ...src, "source-layer": "contours", minzoom: 13, filter: ["==", ["%", ["get", "e"], 20], 0], layout: { "symbol-placement": "line", "text-field": ["concat", ["get", "e"], " m"], "text-font": reg, "text-size": 10 }, paint: { "text-color": "#9a5722", "text-halo-color": p.halo, "text-halo-width": 1.2 } },
    { id: "green-name", type: "symbol", ...src, "source-layer": "ground", minzoom: 13.5, filter: ["all", ["has", "n"], ["step", ["zoom"], ["in", ["get", "k"], ["literal", ["park", "wood"]]], 15.5, ["in", ["get", "k"], ["literal", ["park", "campus", "wood", "medical"]]]]], layout: { "text-padding": 24, "text-field": ["get", "n"], "text-font": reg, "text-size": 11, "text-max-width": 8 }, paint: { ...text, "text-color": theme === "dark" ? "#9fcfae" : "#2b5f3d" } },
    { id: "water-name", type: "symbol", ...src, "source-layer": "ground", minzoom: 11.5, filter: ["all", ["has", "n"], ["==", ["get", "k"], "water"]], layout: { "text-field": ["get", "n"], "text-font": reg, "text-size": 11.5, "text-max-width": 8 }, paint: { ...text, "text-color": p.waterText } },
    { id: "lost-name", type: "symbol", ...src, "source-layer": "lakes_lost", minzoom: 12.5, filter: ["!=", ["get", "n"], "Unknown"], layout: { "text-field": ["get", "n"], "text-font": reg, "text-size": 11 }, paint: { ...text, "text-color": theme === "dark" ? "#c0a6f0" : "#5a3aa0" } },
    { id: "places", type: "symbol", ...src, "source-layer": "places", minzoom: 15.5, layout: { "text-field": ["get", "n"], "text-font": reg, "text-size": 10.5, "text-max-width": 8 }, paint: text },
    { id: "ward-name", type: "symbol", ...src, "source-layer": "wards", minzoom: 11.5, layout: { "text-field": ["get", "n"], "text-font": bold, "text-size": 11, "text-max-width": 7 }, paint: { ...text, "text-color": p.ward } },
    { id: "station-name", type: "symbol", ...src, "source-layer": "stations", minzoom: 12.5, layout: { "text-field": ["get", "n"], "text-font": bold, "text-size": 11.5, "text-offset": [0, 1], "text-anchor": "top", "text-max-width": 8 }, paint: text },
  );
  return {
    version: 8, glyphs: `${origin}/glyphs/{fontstack}/{range}.pbf`,
    light: { anchor: "viewport", color: "#ffffff", intensity: theme === "dark" ? 0.4 : 0.42, position: [1.3, 210, 35] },
    sources: {
      city: { type: "vector", url: `pmtiles://${origin}/tiles/bengaluru.pmtiles`, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, <a href="https://overturemaps.org">Overture Maps</a>, Google, Microsoft' },
      dem: { type: "raster-dem", url: `pmtiles://${origin}/tiles/terrain.pmtiles`, encoding: "terrarium", tileSize: 256, attribution: "Copernicus DEM" },
      esri: { type: "raster", tiles: ["https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 19, bounds: [77.18, 12.65, 77.97, 13.5], attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
    },
    layers: L.filter((l) => l.id !== "risk" && l.id !== "encroach").map((l) => (OFF.has(l.id) ? ({ ...l, layout: { ...l.layout, visibility: "none" } } as LayerSpecification) : l)),
  };
}
/** With the satellite picture on, the drawn map steps back: buildings turn to glass so their real roofs show, and roads, lakes and parks become a light hint. */
/** How solid buildings are over the photo: hardly there from straight above, where the picture says it all, and with a body of their own once the map is tilted. */
export const glass = (pitch: number, mode: ColorMode) => (mode === "plain" ? 0.12 + 0.5 * Math.min(1, Math.max(0, (pitch - 8) / 42)) : 0.45 + 0.35 * Math.min(1, pitch / 50));
export function overPhoto(on: boolean, theme: Theme, mode: ColorMode, pitch: number): [id: string, name: string, value: unknown][] {
  const name = { "text-color": "#ffffff", "text-halo-color": "rgba(10,18,15,.85)", "text-halo-width": 1.6 }, look: Record<string, Record<string, unknown>> = {
    buildings: { "fill-extrusion-opacity": glass(pitch, mode), ...(mode === "plain" ? { "fill-extrusion-color": ["case", ["boolean", ["feature-state", "on"], false], "#e0457b", theme === "dark" ? "#b9b3a6" : "#e4dac8"] } : {}) },
    water: { "fill-opacity": 0.22 }, "road-glow": { "line-opacity": 0 }, "road-case": { "line-opacity": 0 }, road: { "line-opacity": 0.3 }, "road-path": { "line-opacity": 0.25 }, rail: { "line-opacity": 0.5 },
    "road-name": name, "green-name": name, "water-name": name, "station-name": name, "ward-name": name, places: name };
  const base = cityStyle(theme, "", mode).layers as { id: string; paint?: Record<string, unknown> }[]; return Object.entries(look).flatMap(([id, p]) => { const l = base.find((x) => x.id === id); return l ? Object.entries(p).map(([k, v]): [string, string, unknown] => [id, k, on ? v : l.paint?.[k]]) : []; });
}
export const RISK_LAYERS = (["risk", "encroach"] as const).map((id) => ({ id, type: "raster" as const, source: id, paint: { "raster-opacity": 0.75, "raster-fade-duration": 0 } }));
