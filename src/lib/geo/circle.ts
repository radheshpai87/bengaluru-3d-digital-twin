import { area, ccw, insidePoly, pointSeg, type P, type Ring } from "./geometry";

/** Does a footprint reach into the circle around the origin? */
export const reaches = (rings: Ring[], R: number) => rings[0].some((p) => Math.hypot(...p) < R) || rings[0].some((p, i) => pointSeg([0, 0], p, rings[0][(i + 1) % rings[0].length]) < R) || insidePoly([0, 0], rings);
/** Is this edge part of the cut, and not one of the building's own walls? */
export const onRim = (a: P, b: P, R: number) => Math.abs(Math.hypot(...a) - R) < 0.01 && Math.abs(Math.hypot(...b) - R) < 0.01;

/**
 * The parts of a footprint inside the circle, each with its own courtyards.
 * Follows every wall while it is inside; where it leaves, goes round the rim to the next place a wall comes in.
 */
export function cutToCircle(rings: Ring[], R: number): Ring[][] {
  const inR = (p: P) => Math.hypot(...p) <= R; if (rings[0].every(inR)) return [rings];
  const runs: Ring[] = [], whole: Ring[] = [];
  rings.forEach((raw, k) => {
    const r = k ? [...ccw(raw)].reverse() : ccw(raw), pts: { p: P; cut: -1 | 0 | 1 }[] = []; // outside walls run anticlockwise and courtyards clockwise, so the building is always on the left
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], d: P = [b[0] - a[0], b[1] - a[1]], A = d[0] ** 2 + d[1] ** 2, B = a[0] * d[0] + a[1] * d[1], D = B * B - A * (a[0] ** 2 + a[1] ** 2 - R * R); if (inR(a)) pts.push({ p: a, cut: 0 }); if (A < 1e-9 || D <= 0) return;
      const at = (t: number): P => { const p: P = [a[0] + d[0] * t, a[1] + d[1] * t], l = R / Math.hypot(...p); return [p[0] * l, p[1] * l]; }, s = Math.sqrt(D), t0 = (-B - s) / A, t1 = (-B + s) / A, ia = inR(a), ib = inR(b);
      if (!ia && (ib || (t0 > 0 && t1 < 1))) pts.push({ p: at(t0), cut: 1 }); if (!ib && (ia || (t0 > 0 && t1 < 1))) pts.push({ p: at(t1), cut: -1 });
    });
    const first = pts.findIndex((x) => x.cut === 1); if (first < 0) { if (pts.length > 2) whole.push(r); return; }
    let run: Ring = []; for (let i = 0; i < pts.length; i++) { const x = pts[(first + i) % pts.length]; if (x.cut === 1) run = []; run.push(x.p); if (x.cut === -1) runs.push(run); }
  });
  const ang = (p: P) => Math.atan2(p[1], p[0]), left = new Set(runs), out: Ring[][] = [], TAU = 2 * Math.PI, step = Math.min(0.1, 3 / R);
  while (left.size) {
    const start = left.values().next().value as Ring, ring: Ring = []; let cur: Ring | undefined = start;
    while (cur) {
      left.delete(cur); ring.push(...cur); const from = ang(cur[cur.length - 1]); let best: Ring = start, gap = Infinity;
      for (const c of [start, ...left]) { const g = (((ang(c[0]) - from) % TAU) + TAU) % TAU; if (g < gap) { gap = g; best = c; } }
      for (let a = step; a < gap - step / 2; a += step) ring.push([Math.cos(from + a) * R, Math.sin(from + a) * R]); cur = best === start ? undefined : best;
    }
    if (ring.length > 2 && area(ring) > 2) out.push([ring]); // a sliver would only flicker
  }
  for (const h of whole) { const home = out.find((o) => insidePoly(h[0], [o[0]])); if (home) home.push(h); }
  return out;
}
