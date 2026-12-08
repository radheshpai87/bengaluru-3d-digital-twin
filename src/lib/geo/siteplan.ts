import { at as cellAt, paintRoads } from "./analysis";
import { area, bbox, centroid, dist, inside, insidePoly, pointSeg, type P, type Ring } from "./geometry";
import type { Finding } from "./placement";
import type { Part } from "./shapes";
import type { Road, SiteModel } from "./site";

/** Everything around the building: wall, gate, the way in from the street, driveway, parking and planting. */
export interface Boundary { wallHeight: number; /** Plot side that carries the gate, or -1 to choose. */ gateEdge: number; /** Gate position along that side from 0 to 1, or -1 to choose. */ gateAt: number; gateWidth: number; stilt: boolean }
export interface Gate { edge: number; t: number; at: P; along: P; out: P; width: number; foot: P | null }
export interface SitePlan {
  gate: Gate | null; sides: { edge: number; road: string; gap: number }[]; wall: [P, P][]; drive: Ring | null; path: Ring | null; entrance: { at: P; out: P } | null;
  access: { line: P[]; length: number; width: number; road: string } | null; route: { line: P[]; length: number; road: string } | null; bays: { at: P; along: P; under: boolean }[]; trees: P[]; open: number; notes: Finding[];
}
export const FOOT = 1.1, BAY = [2.5, 5] as const;
const OK = new Set(["trunk", "primary", "secondary", "tertiary", "residential", "living_street", "unclassified", "service", "unknown"]), MAIN = new Set(["trunk", "primary", "secondary", "tertiary"]);
const drivable = (r: Road) => OK.has(r.c) && !r.bridge && !r.tunnel, called = (r: Road) => r.name ?? (MAIN.has(r.c) ? `an unnamed ${r.c} road` : "an unnamed street"), add = (p: P, d: P, k: number): P => [p[0] + d[0] * k, p[1] + d[1] * k];
const nearest = (p: P, line: P[]) => { let best = line[0], m = Infinity; for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0, q: P = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q); if (d < m) { m = d; best = q; } } return { at: best, d: m }; };
export const onRing = (p: P, r: Ring) => r.reduce((m, a, i) => Math.min(m, pointSeg(p, a, r[(i + 1) % r.length])), Infinity);

// ---------------------------------------------------------------- the way to the main road
interface Net { n: number; on: Uint8Array; next: Int32Array; d: Float32Array; end: Map<number, string> }
const nets = new WeakMap<SiteModel, Net>();
/** One search outward from every main road in the site, so the way from any gate is then a lookup. */
function network(s: SiteModel): Net {
  const had = nets.get(s); if (had) return had; const n = 512, R = s.radius, c = (2 * R) / n, roads = s.roads.filter(drivable), on = paintRoads(n, R, roads, c * 0.8), next = new Int32Array(n * n).fill(-1), d = new Float32Array(n * n).fill(Infinity), end = new Map<number, string>(), B: number[][] = [[]], w = c / 2;
  for (const r of roads) if (MAIN.has(r.c)) { const m = paintRoads(n, R, [r], c * 0.8), name = called(r); for (let q = 0; q < m.length; q++) if (m[q] && d[q] && Math.hypot(...cellAt(n, R, Math.floor(q / n), q % n)) < R) { d[q] = 0; end.set(q, name); B[0].push(q); } }
  for (let b = 0; b < B.length; b++) for (const q of B[b] ?? []) { if (Math.floor(d[q] / w) !== b) continue; const r = Math.floor(q / n), x = q % n; for (let i = Math.max(0, r - 1); i <= Math.min(n - 1, r + 1); i++) for (let j = Math.max(0, x - 1); j <= Math.min(n - 1, x + 1); j++) { const k = i * n + j; if (!on[k] || k === q) continue; const v = d[q] + (i !== r && j !== x ? c * Math.SQRT2 : c); if (v < d[k] - 1e-4) { d[k] = v; next[k] = q; (B[Math.floor(v / w)] ??= []).push(k); } } }
  const net = { n, on, next, d, end }; nets.set(s, net); return net;
}
function toMain(s: SiteModel, from: P): SitePlan["route"] {
  const g = network(s), R = s.radius, c = (2 * R) / g.n, r0 = Math.floor((R - from[1]) / c), c0 = Math.floor((from[0] + R) / c); let q = -1, m = Infinity;
  for (let r = r0 - 6; r <= r0 + 6; r++) for (let x = c0 - 6; x <= c0 + 6; x++) { if (r < 0 || x < 0 || r >= g.n || x >= g.n) continue; const k = r * g.n + x, e = Math.hypot(r - r0, x - c0); if (g.on[k] && g.d[k] < Infinity && e < m) { m = e; q = k; } }
  if (q < 0) return null; const raw: P[] = [from], length = g.d[q]; for (let i = 0; q >= 0 && i < 4000; i++) { raw.push(cellAt(g.n, R, Math.floor(q / g.n), q % g.n)); if (g.next[q] < 0) break; q = g.next[q]; }
  return { line: simplify(raw, c * 1.6), length, road: g.end.get(q) ?? "the main road" };
}
function simplify(p: P[], tol: number): P[] { if (p.length < 3) return p; let k = 0, m = 0; for (let i = 1; i + 1 < p.length; i++) { const d = pointSeg(p[i], p[0], p[p.length - 1]); if (d > m) { m = d; k = i; } } return m <= tol ? [p[0], p[p.length - 1]] : [...simplify(p.slice(0, k + 1), tol).slice(0, -1), ...simplify(p.slice(k), tol)]; }

// ---------------------------------------------------------------- from the gate to the street
/** Shortest clear strip from the gate to a street, going round buildings, water and the plot itself. */
function reach(s: SiteModel, ring: Ring, g: { at: P; out: P; width: number }, roads: Road[]): SitePlan["access"] {
  const h = g.width / 2, start = add(g.at, g.out, 0.4), near = (q: number) => s.buildings.filter((b) => { const x = bbox(b.rings[0]); return x[0] < start[0] + q && x[2] > start[0] - q && x[1] < start[1] + q && x[3] > start[1] - q; }), blds = near(75), water = s.ground.filter((w) => w.k === "water");
  const clear = (p: P, pad: number) => !blds.some((b) => insidePoly(p, b.rings) || onRing(p, b.rings[0]) < pad) && !water.some((w) => insidePoly(p, w.rings) || onRing(p, w.rings[0]) < pad) && !inside(p, ring), sight = (a: P, b: P) => { const N = Math.max(1, Math.ceil(dist(a, b) / 0.7)); for (let i = 1; i <= N; i++) if (!clear([a[0] + ((b[0] - a[0]) * i) / N, a[1] + ((b[1] - a[1]) * i) / N], h * 0.85)) return false; return true; };
  let best: { road: Road; at: P; d: number } | null = null; for (const r of roads) { const q = nearest(start, r.line), d = q.d - r.w / 2; if (d < 60 && (!best || d < best.d)) best = { road: r, at: q.at, d }; } if (!best) return null;
  const finish = (line: P[], r: Road) => { const L = line.slice(1).reduce((a, p, i) => a + dist(line[i], p), 0); const cut = Math.max(0, Math.min(r.w / 2 - 0.4, dist(line[line.length - 2], line[line.length - 1]) - 0.2)), end = line[line.length - 1], prev = line[line.length - 2], k = dist(prev, end) || 1; return { line: [...line.slice(0, -1), [end[0] + ((prev[0] - end[0]) * cut) / k, end[1] + ((prev[1] - end[1]) * cut) / k] as P], length: Math.max(0, L - r.w / 2), width: g.width, road: called(r) }; }; // stop at the edge of the street
  if (best.d < 0.5 || sight(start, best.at)) return finish([g.at, best.at], best.road);
  // blocked: search a 1.5 m grid
  const c = 1.5, n = 101, o: P = [start[0] - (n * c) / 2, start[1] - (n * c) / 2], pos = (k: number): P => [o[0] + ((k % n) + 0.5) * c, o[1] + (Math.floor(k / n) + 0.5) * c], d = new Float32Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), seen = new Map<number, boolean>(), free = (k: number) => { let v = seen.get(k); if (v === undefined) seen.set(k, (v = clear(pos(k), h * 0.85))); return v; }, B: number[][] = [], s0 = Math.floor(n / 2) * n + Math.floor(n / 2); d[s0] = 0; B[0] = [s0];
  for (let b = 0; b < B.length && b < 200; b++) for (const q of B[b] ?? []) {
    if (Math.floor(d[q] / (c / 2)) !== b) continue; const p = pos(q), hit = q !== s0 && roads.find((r) => nearest(p, r.line).d < r.w / 2);
    if (hit) { const way: P[] = []; for (let k = q; k >= 0; k = prev[k]) way.unshift(pos(k)); way[0] = start; const line: P[] = [g.at, start]; for (let i = 0; i < way.length - 1; ) { let j = way.length - 1; while (j > i + 1 && !sight(way[i], way[j])) j--; line.push(way[j]); i = j; } line.push(nearest(p, hit.line).at); return finish(line, hit); }
    const y = Math.floor(q / n), x = q % n; for (let i = Math.max(0, y - 1); i <= Math.min(n - 1, y + 1); i++) for (let j = Math.max(0, x - 1); j <= Math.min(n - 1, x + 1); j++) { const k = i * n + j; if (k === q || !free(k)) continue; const v = d[q] + (i !== y && j !== x ? c * Math.SQRT2 : c); if (v < d[k] - 1e-4) { d[k] = v; prev[k] = q; (B[Math.floor(v / (c / 2))] ??= []).push(k); } }
  }
  return null;
}

// ---------------------------------------------------------------- the plan
export function sitePlan(ring: Ring, parts: Part[], front: number, s: SiteModel, o: Boundary): SitePlan {
  const n = ring.length, c = centroid(ring), roads = s.roads.filter((r) => drivable(r) && nearest(c, r.line).d < 110), notes: Finding[] = [], ground = parts.filter((p) => p.from === 0), solid = (p: P) => ground.some((q) => inside(p, q.ring)), A = area(ring), say = (level: Finding["level"], title: string, detail: string) => notes.push({ level, title, detail });
  const side = (i: number) => { const a = ring[i], b = ring[(i + 1) % n], L = dist(a, b) || 1, along: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let out: P = [along[1], -along[0]]; if (inside(add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], out, 0.05), ring)) out = [-out[0], -out[1]]; return { a, b, L, along, out }; };
  const sides = ring.map((_, i) => { const e = side(i), m = add(e.a, e.along, e.L / 2); let road = "", gap = Infinity; for (const r of roads) { const q = nearest(m, r.line), d = q.d - r.w / 2; if ((q.at[0] - m[0]) * e.out[0] + (q.at[1] - m[1]) * e.out[1] > 0.5 * q.d && d < gap) { gap = d; road = called(r); } } return { edge: i, road, gap }; }).filter((x) => x.gap < 15 || x.edge === front);
  const none: SitePlan = { gate: null, sides, wall: ring.map((a, i) => [a, ring[(i + 1) % n]]), drive: null, path: null, entrance: null, access: null, route: null, bays: [], trees: [], open: 1, notes };
  const edge = sides.some((x) => x.edge === o.gateEdge) ? o.gateEdge : front, e = side(edge), foot = e.L > o.gateWidth + FOOT + 1.6, width = Math.min(o.gateWidth, e.L - 0.6);
  if (width < 2.4) { say("check", "No room for a vehicle gate", `This side is ${e.L.toFixed(1)} m long. Choose another side.`); return none; }
  const make = (t: number): Gate => { const half = width / 2 + 0.3, k = Math.max(half, Math.min(e.L - half - (foot ? FOOT + 0.5 : 0), t * e.L)); return { edge, t: k / e.L, at: add(e.a, e.along, k), along: e.along, out: e.out, width, foot: foot ? add(e.a, e.along, k + width / 2 + 0.5 + FOOT / 2) : null }; };
  // Best spot: short way out, no tree, pier or stop in front, and away from a street corner.
  const trouble = (g: Gate) => { const mouth = add(g.at, g.out, 2.5), tree = s.trees.filter((t) => dist(t.at, mouth) < g.width / 2 + 1.5).length, pier = s.piers.filter((p) => dist(p.at, mouth) < g.width / 2 + 2).length, bus = s.bus.some((p) => dist(p.at, mouth) < 9); let corner = Infinity; const own = roads.reduce<Road | null>((b, r) => (!b || nearest(g.at, r.line).d < nearest(g.at, b.line).d ? r : b), null); for (const r of roads) if (r !== own && own) for (const q of [r.line[0], r.line[r.line.length - 1]]) if (nearest(q, own.line).d < 1.5) corner = Math.min(corner, dist(q, g.at)); return { tree, pier, bus, corner }; };
  const run = (g: Gate) => { let k = 0.6; const max = Math.sqrt(A) * 2; while (k < max) { const p = add(g.at, g.out, -k); if (!inside(p, ring) || solid(p)) break; k += 0.4; } return k - 0.4; };
  let gate = make(o.gateAt); if (o.gateAt < 0) { let m = Infinity; for (const t of [0.5, 0.15, 0.25, 0.35, 0.65, 0.75, 0.85]) { const g = make(t), x = trouble(g), v = x.tree * 6 + x.pier * 40 + (x.bus ? 15 : 0) + Math.max(0, 8 - x.corner) * 3 + Math.abs(t - 0.5) - Math.min(12, run(g)) * 0.25; if (v < m) { m = v; gate = make(t); } } }
  const x = trouble(gate), spots: P[] = [gate.at];
  if (x.tree) say("check", x.tree === 1 ? "A tree stands in front of the gate" : `${x.tree} trees stand in front of the gate`, "Move the gate. Cutting a street tree needs the tree officer's permission."); if (x.pier) say("check", "A pier stands in front of the gate", "Move the gate along the wall or to another side."); if (x.bus) say("check", "The gate opens at a bus stop", "Move it so cars do not cross the stop."); if (x.corner < 6) say("check", "The gate is close to a street corner", `${x.corner.toFixed(0)} m from a junction. Cars turning in would block it.`);
  const access = reach(s, ring, gate, roads), route = access ? toMain(s, access.line[access.line.length - 1]) : null;
  if (!access) say("check", "No clear way from the gate to a street", "Buildings or water are in the way within about 70 m. Try another side."); else if (access.length > 3) say("check", `${access.length.toFixed(0)} m of access road is needed outside the plot`, "The strip crosses land that may belong to someone else. You need a right of way over it.");
  // wall, with gaps for the gate and the small gate beside it
  const gaps: [number, number][] = [[gate.t * e.L - width / 2, gate.t * e.L + width / 2], ...(gate.foot ? [[gate.t * e.L + width / 2 + 0.5, gate.t * e.L + width / 2 + 0.5 + FOOT] as [number, number]] : [])], wall: [P, P][] = [];
  ring.forEach((a, i) => { const b = ring[(i + 1) % n]; if (i !== edge) { wall.push([a, b]); return; } let k = 0; for (const [p, q] of gaps) { if (p - k > 0.05) wall.push([add(a, e.along, k), add(a, e.along, p)]); k = q; } if (e.L - k > 0.05) wall.push([add(a, e.along, k), b]); });
  const strip = (p: P, w: number, k: number): Ring => { const a = add(p, e.along, -w / 2), b = add(p, e.along, w / 2); return [a, b, add(b, e.out, -k), add(a, e.out, -k)]; }, depth = run(gate), drive = depth > 0.5 ? strip(gate.at, width, depth) : null;
  const fg = gate.foot ? { ...gate, at: gate.foot } : gate, fd = run(fg), end = add(fg.at, e.out, -fd), entrance = solid(add(end, e.out, -0.9)) ? { at: end, out: e.out } : null, path = gate.foot && fd > 0.5 ? strip(gate.foot, FOOT, fd) : null;
  // parking: under the building on stilts, otherwise in a forecourt deep enough for a bay and an aisle
  const bays: SitePlan["bays"] = [], lot = (q: P, along: P) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(add(q, along, (a * BAY[0]) / 2), [-along[1], along[0]], (b * BAY[1]) / 2));
  if (o.stilt) for (const p of ground) { const us = p.ring.map((q) => q[0] * e.along[0] + q[1] * e.along[1]), vs = p.ring.map((q) => -(q[0] * e.out[0] + q[1] * e.out[1])), u1 = Math.max(...us), v1 = Math.max(...vs); let row = 0; for (let v = Math.min(...vs) + 0.4 + BAY[1] / 2; v + BAY[1] / 2 < v1 && bays.length < 240; v += row++ % 2 ? BAY[1] + 0.1 : BAY[1] + 5.5) for (let u = Math.min(...us) + 0.4 + BAY[0] / 2; u + BAY[0] / 2 < u1; u += BAY[0] + 0.15) { const q: P = [e.along[0] * u - e.out[0] * v, e.along[1] * u - e.out[1] * v]; if (lot(q, e.along).every((k) => inside(k, p.ring)) && !(Math.abs((q[0] - gate.at[0]) * e.along[0] + (q[1] - gate.at[1]) * e.along[1]) < width / 2 + BAY[0] / 2)) bays.push({ at: q, along: e.along, under: true }); } }
  else if (depth > BAY[1] + 3.2) for (let k = BAY[0] / 2 + 0.6; k + BAY[0] / 2 < e.L - 0.4 && bays.length < 80; k += BAY[0] + 0.1) { const q = add(add(e.a, e.along, k), e.out, -(depth - BAY[1] / 2 - 0.6)), box = lot(q, e.along); if (box.every((p) => inside(p, ring) && !solid(p) && onRing(p, ring) > 0.3) && Math.abs(k - gate.t * e.L) > width / 2 + BAY[0] / 2 && !(path && box.some((p) => inside(p, path)))) bays.push({ at: q, along: e.along, under: false }); }
  // trees where there is at least 2 m to a wall on one side and a building on the other
  const trees: P[] = [], b = bbox(ring), okTree = (p: P) => inside(p, ring) && onRing(p, ring) > 1.2 && !solid(p) && ground.every((q) => onRing(p, q.ring) > 2.2) && !(drive && (inside(p, drive) || onRing(p, drive) < 1)) && !(path && (inside(p, path) || onRing(p, path) < 0.7)) && bays.every((q) => dist(q.at, p) > 3.6) && trees.every((q) => dist(p, q) > 5.5) && spots.every((q) => dist(p, q) > 4);
  const st = Math.max(1.4, Math.sqrt(A) / 60); for (let y = b[1]; y < b[3] && trees.length < 90; y += st) for (let q = b[0]; q < b[2]; q += st) if (okTree([q, y])) trees.push([q, y]);
  const built = ground.reduce((a, p) => a + area(p.ring), 0); return { gate, sides, wall, drive, path, entrance, access, route, bays, trees, open: Math.max(0, 1 - (built + (drive ? area(drive) : 0) + (path ? area(path) : 0) + bays.filter((q) => !q.under).length * BAY[0] * BAY[1]) / A), notes };
}
