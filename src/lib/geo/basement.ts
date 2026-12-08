import { area, bbox, dist, inside, type P, type Ring } from "./geometry";
import { BAY } from "./siteplan";

/** Parking floors under a building: where the ramp goes, and how many cars really fit between the walls. */
export interface Basement { ring: Ring; levels: number; /** Floor to floor. */ height: number; bays: { at: P; along: P }[]; /** Top and bottom of the first slope, or null when the plot is too short for one. */ ramp: { from: P; to: P; width: number; along: P } | null; core: { at: P; along: P; w: number; d: number }; columns: P[]; aisles: { a: P; b: P }[] }
export const LEVEL = 3.3, SLOPE = 8, AISLE = 6; // metres per floor, a fall of 1 in 8, and the lane between two rows: common figures, not quoted rules

export function basement(ring: Ring, along: P, out: P, levels: number): Basement | null {
  if (levels < 1 || ring.length < 3 || area(ring) < 60) return null;
  const to = (p: P): P => [p[0] * along[0] + p[1] * along[1], -(p[0] * out[0] + p[1] * out[1])], back = (u: number, v: number): P => [along[0] * u - out[0] * v, along[1] * u - out[1] * v], q = ring.map(to), [u0, v0, u1, v1] = bbox(q), W = u1 - u0, D = v1 - v0, [bw, bd] = BAY, whole = (u: number, v: number, w: number, d: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => inside([u + (a * w) / 2, v + (b * d) / 2], q));
  const many = area(ring) > 900, rw = many ? 6 : 3.5, need = LEVEL * SLOPE, hasRamp = D > need + 2 && W > rw + bd + 4, ru = u1 - 0.3 - rw / 2, ramp = hasRamp ? { from: back(ru, v0 + 0.5), to: back(ru, v0 + 0.5 + need), width: rw, along } : null;
  const cw = Math.min(6, W * 0.2), cd = Math.min(5, D * 0.2), cu = (u0 + (hasRamp ? ru - rw / 2 : u1)) / 2, cv = v0 + D / 2, core = { at: back(cu, cv), along, w: cw, d: cd }, bays: Basement["bays"] = [], columns: P[] = [], aisles: Basement["aisles"] = [], end = hasRamp ? ru - rw / 2 - 0.2 : u1;
  // pairs of rows share a lane: bay, lane, bay
  for (let v = v0 + 0.3; v + bd < v1; ) { const rows = v + 2 * bd + AISLE < v1 ? [v + bd / 2, v + bd + AISLE + bd / 2] : v + bd + AISLE * 0.8 < v1 || v > v0 + 1 ? [v + bd / 2] : []; if (!rows.length) break; let any = false;
    for (const r of rows) { let k = 0; for (let u = u0 + 0.3 + bw / 2; u + bw / 2 < end; u += bw + (++k % 3 ? 0 : 0.5)) { if (!whole(u, r, bw, bd) || (Math.abs(u - cu) < (bw + cw) / 2 + 0.3 && Math.abs(r - cv) < (bd + cd) / 2 + 0.6)) continue; bays.push({ at: back(u, r), along }); any = true; if (k % 3 === 2) columns.push(back(u + bw / 2 + 0.25, r)); } }
    if (any) aisles.push({ a: back(u0 + 0.6, v + bd + AISLE / 2), b: back(u1 - 0.6, v + bd + AISLE / 2) }); v += 2 * bd + AISLE + 0.2; }
  return { ring, levels, height: LEVEL, bays, ramp, core, columns: columns.filter((c, i) => columns.findIndex((x) => dist(x, c) < 1) === i), aisles: aisles.filter((x) => inside([(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2], ring)) };
}
