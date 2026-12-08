import { area, ccw, type P, type Ring } from "./geometry";

/** Building forms, drawn in a unit square: u runs along the road, v runs away from it. Each rectangle is [u0, v0, u1, v1]. */
type Box = [number, number, number, number];
export const SHAPES = {
  block: { label: "Block", wings: false }, l: { label: "L", wings: true }, u: { label: "U", wings: true }, t: { label: "T", wings: true }, h: { label: "H", wings: true },
  court: { label: "Courtyard", wings: true }, round: { label: "Round", wings: false }, podium: { label: "Tower on a base", wings: false }, steps: { label: "Stepped", wings: false },
} as const;
export type Shape = keyof typeof SHAPES;
export interface Form { shape: Shape; /** Share of the buildable width and depth that is used. */ size: number; /** Wing thickness as a share of the short side. */ wing: number; /** Quarter turns. */ turn: number; floors: number; /** Blocks side by side along the road, and one behind another, with this many metres between them. */ across?: number; deep?: number; gap?: number }
/** One convex piece of the building, from the floor `from` up to the floor `to`. Pieces never overlap on the same floor. */
export interface Part { ring: Ring; from: number; to: number; /** Which building it belongs to, when there are several. */ block: number }

function plan(f: Form, w: number, d: number): { box?: Box; from: number; to: number }[] {
  const n = f.floors, m = Math.min(w, d) * Math.min(0.48, f.wing), a = Math.min(0.48, m / w), b = Math.min(0.48, m / d), all = (x: Box[]) => x.map((box) => ({ box, from: 0, to: n }));
  switch (f.shape) {
    case "l": return all([[0, 1 - b, 1, 1], [0, 0, a, 1 - b]]);
    case "u": return all([[0, 1 - b, 1, 1], [0, 0, a, 1 - b], [1 - a, 0, 1, 1 - b]]);
    case "t": return all([[0, 1 - b, 1, 1], [0.5 - a / 2, 0, 0.5 + a / 2, 1 - b]]);
    case "h": return all([[0, 0, a, 1], [1 - a, 0, 1, 1], [a, 0.5 - b / 2, 1 - a, 0.5 + b / 2]]);
    case "court": return all([[0, 0, 1, b], [0, 1 - b, 1, 1], [0, b, a, 1 - b], [1 - a, b, 1, 1 - b]]);
    case "round": return [{ from: 0, to: n }];
    case "podium": { const base = n < 3 ? 1 : 2; return n < 2 ? all([[0, 0, 1, 1]]) : [{ box: [0, 0, 1, 1], from: 0, to: base }, { box: [0.2, 0.2, 0.8, 0.8], from: base, to: n }]; }
    case "steps": { const k = Math.min(4, n); return Array.from({ length: k }, (_, i) => ({ box: [0, (i * 0.55) / k, 1, 1] as Box, from: Math.round((i * n) / k), to: Math.round(((i + 1) * n) / k) })); }
    default: return all([[0, 0, 1, 1]]);
  }
}
/** Both rings convex. */
export function clipConvex(r: Ring, clip: Ring): Ring {
  const c = ccw(clip); let out = r;
  c.forEach((a, i) => { const b = c[(i + 1) % c.length], s = (p: P) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), next: Ring = []; out.forEach((p, k) => { const q = out[(k + 1) % out.length], x = s(p), y = s(q); if (x >= 0) next.push(p); if (x >= 0 !== y >= 0) { const t = x / (x - y); next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); out = next; });
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; });
}
/** Fit a form inside the buildable outline, square to the road edge a-b. Whatever pokes out of an irregular outline is cut off. */
export function buildParts(envelope: Ring, a: P, b: P, f: Form): Part[] {
  if (envelope.length < 3) return []; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], mid = envelope.reduce<P>((s, p) => [s[0] + p[0] / envelope.length, s[1] + p[1] / envelope.length], [0, 0]);
  let y: P = [-x[1], x[0]]; if ((mid[0] - a[0]) * y[0] + (mid[1] - a[1]) * y[1] < 0) y = [-y[0], -y[1]];
  const us = envelope.map((p) => p[0] * x[0] + p[1] * x[1]), vs = envelope.map((p) => p[0] * y[0] + p[1] * y[1]), u00 = Math.min(...us), v00 = Math.min(...vs), s = f.size, t = ((f.turn % 4) + 4) % 4, odd = t % 2 === 1;
  const nx = Math.max(1, f.across ?? 1), ny = Math.max(1, f.deep ?? 1), gap = f.gap ?? 0, W = (Math.max(...us) - u00 - gap * (nx - 1)) / nx, D = (Math.max(...vs) - v00 - gap * (ny - 1)) / ny; if (W < 3 || D < 3) return [];
  const one = (u0: number, v0: number, block: number): Part[] => {
    const put = ([u, v]: P): P => { for (let i = 0; i < t; i++) [u, v] = [1 - v, u]; const U = u0 + W * (0.5 + (u - 0.5) * s), V = v0 + D * (0.5 + (v - 0.5) * s); return [x[0] * U + y[0] * V, x[1] * U + y[1] * V]; };
    return plan(f, (odd ? D : W) * s, (odd ? W : D) * s).filter((q) => q.to > q.from).map((q) => ({ block, from: q.from, to: q.to, ring: ccw(clipConvex(ccw((q.box ? [[q.box[0], q.box[1]], [q.box[2], q.box[1]], [q.box[2], q.box[3]], [q.box[0], q.box[3]]] : Array.from({ length: 48 }, (_, i) => [0.5 + Math.cos((i / 48) * 2 * Math.PI) / 2, 0.5 + Math.sin((i / 48) * 2 * Math.PI) / 2])).map((p) => put(p as P))), envelope)) })).filter((q) => q.ring.length > 2 && area(q.ring) > (nx * ny > 1 ? 12 : 1));
  };
  return Array.from({ length: nx * ny }, (_, i) => one(u00 + (i % nx) * (W + gap), v00 + Math.floor(i / nx) * (D + gap), i)).flat();
}
/** For the buttons: the same plan, seen from above with the road at the bottom. */
export const thumb = (shape: Shape) => plan({ shape, size: 1, wing: 0.32, turn: 0, floors: 8 }, 1, 1).map((q) => q.box ?? null);
