import { reaches } from "./circle";
import { VectorTile, type VectorTileFeature } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { area, bbox, centroid, dist, Frame, insidePoly, type P, type Ring } from "./geometry";
import { archive } from "./range";
import type { Building, Deck, SiteModel } from "./site";

export const TILES = "/tiles/bengaluru.pmtiles", GROUND = "/tiles/ground.pmtiles";
export const TERRAIN = "/tiles/terrain.pmtiles";
export const cityTiles = () => archive(TILES);

const Z = 15, MERC = 20037508.342789244;
type Props = Record<string, string | number | undefined>;

export async function loadTile(x: number, y: number, signal?: AbortSignal, z = Z) {
  const t = await cityTiles().getZxy(z, x, y, signal);
  return t ? new VectorTile(new PbfReader(new Uint8Array(t.data))) : null;
}
export function tileRange(f: Frame, r: number) {
  const s = (2 * MERC) / 2 ** Z, m = r / f.k;
  return { x0: Math.floor((f.mx - m + MERC) / s), x1: Math.floor((f.mx + m + MERC) / s), y0: Math.floor((MERC - f.my - m) / s), y1: Math.floor((MERC - f.my + m) / s) };
}
/** Tile units to local metres. */
export function geometry(ft: VectorTileFeature, f: Frame, x: number, y: number, z = Z): P[][] {
  const s = (2 * MERC) / 2 ** z / ft.extent, ox = -MERC + x * s * ft.extent, oy = MERC - y * s * ft.extent;
  return ft.loadGeometry().map((r) => r.map((p) => f.fromMercator(ox + p.x * s, oy - p.y * s)));
}
/** A stretch of flyover or viaduct as the map stores it: a line, with a height for each point. */
export function deckOf(p: Record<string, unknown>, line: P[] | undefined): Deck | null { const z = String(p.z).split(",").map((v) => +v / 10); return line && z.length === line.length ? { k: p.k as Deck["k"], name: String(p.n ?? ""), color: String(p.c), w: Number(p.w), building: p.b === 1, line, z, fill: p.f === 1 } : null; }
/** Split MVT rings into polygons: a ring wound like the first one starts a new outline. */
function polygons(rings: P[][]): Ring[][] {
  const out: Ring[][] = []; let sign = 0;
  for (const r0 of rings) {
    const r = r0.slice(0, -1); if (r.length < 3) continue;
    let a = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; });
    if (Math.abs(a) < 0.1) continue;
    sign ||= Math.sign(a);
    if (Math.sign(a) === sign) out.push([r]); else out[out.length - 1]?.push(r);
  }
  return out;
}

export async function loadSite(lon: number, lat: number, radius: number, name: string, signal?: AbortSignal): Promise<SiteModel> {
  const frame = new Frame(lon, lat), T = tileRange(frame, radius + 60), jobs: Promise<[number, number, VectorTile | null]>[] = [];
  for (let x = T.x0; x <= T.x1; x++) for (let y = T.y0; y <= T.y1; y++) jobs.push(loadTile(x, y, signal).then((t) => [x, y, t]));
  const [tiles, elevation] = await Promise.all([Promise.all(jobs), loadElevation(frame, radius, signal)]);
  const m: SiteModel = { frame, radius, name, buildings: [], roads: [], ground: [], drains: [], lostLakes: [], decks: [], piers: [], trees: [], places: [], bus: [], stations: [], metro: [], contours: [], open: [], ward: null, elevation };
  const near = (p: P, pad = 0) => Math.hypot(p[0], p[1]) <= radius + pad;
  const touches = (ps: P[], pad = 0) => { const b = bbox(ps), R = radius + pad; return b[0] < R && b[2] > -R && b[1] < R && b[3] > -R; };

  for (const [x, y, t] of tiles) {
    if (!t) continue;
    const each = (layer: string, fn: (p: Props, g: P[][], id: number) => void) => {
      const L = t.layers[layer]; if (!L) return;
      for (let i = 0; i < L.length; i++) { const ft = L.feature(i); fn(ft.properties as Props, geometry(ft, frame, x, y), ft.id ?? 0); }
    };
    const str = (v: unknown) => (v == null || v === "" ? undefined : String(v));
    each("buildings", (p, g, id) => {
      for (const rings of polygons(g)) {
        const at = centroid(rings[0]); if (!reaches(rings, radius - 0.5)) continue;
        m.buildings.push({ id, name: str(p.n), h: Math.max(2.5, Number(p.h) / 10), hs: Number(p.hs) as Building["hs"], e: Number(p.e), use: String(p.u), useMapped: p.um === 1, rings, at });
      }
    });
    each("roads", (p, g) => g.forEach((line) => { if (touches(line)) m.roads.push({ name: str(p.n), c: String(p.c), w: Number(p.w), bridge: p.br === 1, tunnel: p.tn === 1, line }); }));
    each("ground", (p, g) => polygons(g).forEach((rings) => { if (touches(rings[0])) m.ground.push({ k: String(p.k), name: str(p.n), rings }); }));
    each("lakes_lost", (p, g) => polygons(g).forEach((rings) => { if (touches(rings[0])) m.lostLakes.push({ name: str(p.n), year: str(p.y), rings }); }));
    each("openland", (p, g) => polygons(g).forEach((rings) => { if (touches(rings[0])) m.open.push({ area: area(rings[0]), rings }); }));
    each("drains", (p, g) => g.forEach((line) => { if (touches(line, 40)) m.drains.push({ k: p.k === "primary" ? "primary" : "secondary", name: str(p.n), line }); }));
    each("contours", (p, g) => g.forEach((line) => { if (touches(line)) m.contours.push({ e: Number(p.e), line }); }));
    each("metro", (p, g) => g.forEach((line) => { if (touches(line)) m.metro.push({ l: String(p.l), color: String(p.c), underground: p.u === 1, status: Number(p.b), line }); }));
    each("decks", (p, g) => { const d = deckOf(p, g[0]); if (d?.line.some((q) => near(q))) m.decks.push(d); });
    const pts = (layer: string, fn: (p: Props, at: P) => void) => each(layer, (p, g) => { const at = g[0]?.[0]; if (at && near(at)) fn(p, at); });
    pts("piers", (p, at) => m.piers.push({ at, h: Number(p.h) / 10, generated: p.gen === 1, metro: p.m === 1 }));
    pts("trees", (p, at) => { if (near(at, -0.35 * Number(p.h))) m.trees.push({ at, h: Number(p.h), r: Number(p.r) / 100 }); }); // a crown must not hang over the edge
    pts("places", (p, at) => m.places.push({ name: String(p.n), c: String(p.c ?? ""), at }));
    pts("bus", (p, at) => m.bus.push({ name: String(p.n), c: "bus_stop", at }));
    pts("stations", (p, at) => m.stations.push({ name: String(p.n), c: "metro", at }));
    each("wards", (p, g) => { if (!m.ward && polygons(g).some((r) => insidePoly([0, 0], r))) m.ward = { name: String(p.n), no: str(p.no), corp: str(p.co) }; });
  }
  // Points sit in the tile buffer of their neighbours too, so the same stop can arrive twice.
  const unique = <A extends { at: P; name: string }>(a: A[]) => a.filter((p, i) => a.findIndex((q) => q.name === p.name && dist(p.at, q.at) < 1.5) === i);
  m.places = unique(m.places); m.bus = unique(m.bus); m.stations = unique(m.stations);
  return m;
}

/** Bilinear sampler over the int16 ground tiles at zoom 12 (about 37 m per sample). */
async function loadElevation(f: Frame, radius: number, signal?: AbortSignal): Promise<(p: P) => number> {
  const heights = archive(GROUND);
  const z = 12, size = (2 * MERC) / 2 ** z, m = (radius + 200) / f.k;
  const x0 = Math.floor((f.mx - m + MERC) / size), x1 = Math.floor((f.mx + m + MERC) / size), y0 = Math.floor((MERC - f.my - m) / size), y1 = Math.floor((MERC - f.my + m) / size);
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, g = new Float32Array(W * H).fill(NaN);
  await Promise.all(Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, async (_, i) => {
    const x = x0 + (i % (x1 - x0 + 1)), y = y0 + Math.floor(i / (x1 - x0 + 1)), t = await heights.getZxy(z, x, y, signal);
    if (!t) return;
    const d = new DataView(t.data);
    for (let r = 0; r < 256; r++) for (let k = 0; k < 256; k++) g[((y - y0) * 256 + r) * W + (x - x0) * 256 + k] = d.getInt16((r * 256 + k) * 2, true) / 10;
  }));
  if (g.every(Number.isNaN)) throw new Error("Ground height data is missing for this place");
  const at = (c: number, r: number) => g[Math.max(0, Math.min(H - 1, r)) * W + Math.max(0, Math.min(W - 1, c))];
  return ([px, py]) => {
    const X = ((px / f.k + f.mx + MERC) / size - x0) * 256 - 0.5, Y = ((MERC - (py / f.k + f.my)) / size - y0) * 256 - 0.5, c = Math.floor(X), r = Math.floor(Y), u = X - c, v = Y - r;
    return (at(c, r) * (1 - u) + at(c + 1, r) * u) * (1 - v) + (at(c, r + 1) * (1 - u) + at(c + 1, r + 1) * u) * v;
  };
}
