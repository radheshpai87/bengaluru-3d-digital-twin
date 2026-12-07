export type P = [number, number]; // metres, x east, y north
export type Ring = P[];
export type LonLat = [number, number];

const R = 6378137;
/** Local metres around an origin. Web Mercator scaled by cos(lat), so it lines up exactly with the tiles. */
export class Frame {
  readonly k: number; readonly mx: number; readonly my: number;
  constructor(public readonly lon: number, public readonly lat: number) {
    this.k = Math.cos((lat * Math.PI) / 180);
    [this.mx, this.my] = toMercator(lon, lat);
  }
  from(lon: number, lat: number): P { const [x, y] = toMercator(lon, lat); return this.fromMercator(x, y); }
  fromMercator(x: number, y: number): P { return [(x - this.mx) * this.k, (y - this.my) * this.k]; }
  to([x, y]: P): LonLat {
    const X = x / this.k + this.mx, Y = y / this.k + this.my;
    return [(X / R) * (180 / Math.PI), (2 * Math.atan(Math.exp(Y / R)) - Math.PI / 2) * (180 / Math.PI)];
  }
}
export function toMercator(lon: number, lat: number): P {
  return [(lon * Math.PI * R) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
}

export const signedArea = (r: Ring) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const area = (r: Ring) => Math.abs(signedArea(r));
export const ccw = (r: Ring): Ring => (signedArea(r) < 0 ? [...r].reverse() : r);
export const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function centroid(r: Ring): P {
  const A = signedArea(r); if (Math.abs(A) < 1e-9) return r[0];
  let x = 0, y = 0;
  r.forEach((p, i) => { const q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; });
  return [x / (6 * A), y / (6 * A)];
}
export function inside(p: P, r: Ring) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
/** rings[0] is the outline, the rest are holes. */
export const insidePoly = (p: P, rings: Ring[]) => inside(p, rings[0]) && !rings.slice(1).some((h) => inside(p, h));

const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
export function segCross(a: P, b: P, c: P, d: P) {
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
export function pointSeg(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const segSeg = (a: P, b: P, c: P, d: P) => (segCross(a, b, c, d) ? 0 : Math.min(pointSeg(a, c, d), pointSeg(b, c, d), pointSeg(c, a, b), pointSeg(d, a, b)));

/** Shortest distance from a plot outline to a line; 0 if they touch. */
export function ringLine(r: Ring, line: P[]) {
  if (line.some((p) => inside(p, r))) return 0;
  let m = Infinity;
  for (let i = 0; i < r.length; i++) for (let j = 0; j + 1 < line.length; j++) m = Math.min(m, segSeg(r[i], r[(i + 1) % r.length], line[j], line[j + 1]));
  return m;
}
/** Shortest distance between a plot outline and a polygon with holes; 0 if they overlap. */
export function ringPoly(r: Ring, poly: Ring[]) {
  if (insidePoly(r[0], poly) || inside(poly[0][0], r)) return 0;
  return Math.min(...poly.map((h) => ringLine(r, [...h, h[0]])));
}
export const isConvex = (r: Ring) => { let s = 0; for (let i = 0; i < r.length; i++) { const c = cross(r[i], r[(i + 1) % r.length], r[(i + 2) % r.length]); if (Math.abs(c) < 1e-6) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true; };
export function selfIntersects(r: Ring) {
  for (let i = 0; i < r.length; i++) for (let j = i + 2; j < r.length; j++) if ((i || j < r.length - 1) && segCross(r[i], r[(i + 1) % r.length], r[j], r[(j + 1) % r.length])) return true;
  return false;
}
/** Move each edge of a convex ring inward by its own distance. Returns [] if nothing is left. */
export function inset(ring: Ring, d: number[]): Ring {
  const r = signedArea(ring) < 0 ? [...ring].reverse() : ring, dd = signedArea(ring) < 0 ? r.map((_, i) => d[(2 * r.length - 2 - i) % r.length]) : d;
  let out: Ring = r;
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], L = dist(a, b) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const side = (p: P) => (p[0] - a[0]) * nx + (p[1] - a[1]) * ny - dd[i], next: Ring = [];
    out.forEach((p, k) => {
      const q = out[(k + 1) % out.length], s = side(p), t = side(q);
      if (s >= 0) next.push(p);
      if (s >= 0 !== t >= 0) { const u = s / (s - t); next.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); }
    });
    out = next;
  });
  return out.length >= 3 && area(out) > 0.5 ? out : [];
}
export const rectangle = (c: P, w: number, d: number, angle: number): Ring => {
  const k = Math.cos(angle), s = Math.sin(angle);
  return ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as P[]).map(([x, y]) => [c[0] + x * k - y * s, c[1] + x * s + y * k]);
};
export const bbox = (r: P[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of r) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d] as const; };
