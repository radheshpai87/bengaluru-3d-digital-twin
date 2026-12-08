import * as THREE from "three";
import { cutToCircle, onRim } from "../geo/circle";
import { ccw, type P, type Ring } from "../geo/geometry";
import type { Building, Deck, SiteModel } from "../geo/site";

export type Ground = (p: P) => number; // local height, 0 at the site centre
export const V = (p: P, y: number) => new THREE.Vector3(p[0], y, -p[1]);

/** Growable buffers. Plain arrays are far slower at a few hundred thousand vertices. */
export class Mesher {
  pos: number[] = []; nor: number[] = []; wall: number[] = []; idx: number[] = [];
  get count() { return this.pos.length / 3; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = -1, v = -1) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.wall.push(u, v); return this.count - 1; }
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, a, c, d); }
  build(extra: Record<string, THREE.BufferAttribute> = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute("aWall", new THREE.Float32BufferAttribute(this.wall, 2));
    for (const k in extra) g.setAttribute(k, extra[k]);
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}

/** Walls and flat roof for a footprint with holes. aWall = (metres along the wall, metres above base); -1 marks a roof, or the plain face where `rim` cuts a building. */
export function extrude(m: Mesher, rings: Ring[], base: number, top: number, sink = 1.5, rim = 0) {
  const out = ccw(rings[0]), holes = rings.slice(1).map((h) => [...ccw(h)].reverse());
  for (const r of [out, ...holes]) {
    let u = 0;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.02) continue;
      const nx = (b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, cut = rim > 0 && onRim(a, b, rim), s = cut ? -1 : u, t = cut ? -1 : u + L;
      const A = m.vert(a[0], base - sink, -a[1], nx, 0, nz, s, -sink), B = m.vert(b[0], base - sink, -b[1], nx, 0, nz, t, -sink), C = m.vert(b[0], top, -b[1], nx, 0, nz, t, top - base), D = m.vert(a[0], top, -a[1], nx, 0, nz, s, top - base);
      m.quad(A, B, C, D); u += L;
    }
  }
  flat(m, [out, ...holes], () => top);
}
export function flat(m: Mesher, rings: Ring[], y: (p: P) => number) {
  const to = (r: Ring) => r.map((p) => new THREE.Vector2(p[0], p[1])), all = rings.flat(), s = m.count;
  const tri = THREE.ShapeUtils.triangulateShape(to(rings[0]), rings.slice(1).map(to));
  for (const p of all) m.vert(p[0], y(p), -p[1], 0, 1, 0);
  for (const [a, b, c] of tri) { const A = all[a], B = all[b], C = all[c], up = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0; m.idx.push(s + a, s + (up ? b : c), s + (up ? c : b)); }
}

/** Buildings are cut where the circle ends. Their full footprints stay in the data, for exports and for checking a plot. */
export function buildingsMesh(list: Building[], ground: Ground, radius: number) {
  const m = new Mesher(), ranges = new Uint32Array(list.length + 1), verts = new Uint32Array(list.length + 1), base = new Float32Array(list.length);
  list.forEach((b, i) => {
    const R = radius - 0.3, parts = cutToCircle(b.rings, R), g = Math.min(...(parts.length ? parts.flatMap((p) => p[0]) : b.rings[0]).map(ground)); base[i] = g; for (const p of parts) extrude(m, p, g, g + b.h, 1.5, R);
    ranges[i + 1] = m.idx.length / 3; verts[i + 1] = m.count;
  });
  const n = m.count, seed = new Float32Array(n), tall = new Float32Array(n);
  list.forEach((b, i) => { const s = (Math.abs(Math.sin(b.at[0] * 12.9898 + b.at[1] * 78.233)) * 43758.5453) % 1; seed.fill(s, verts[i], verts[i + 1]); tall.fill(b.h, verts[i], verts[i + 1]); });
  const color = new THREE.Uint8BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true);
  return { geometry: m.build({ color, aSeed: new THREE.BufferAttribute(seed, 1), aTall: new THREE.BufferAttribute(tall, 1) }), ranges, verts, base };
}

/** Resample a line so it follows the ground, then give each point a mitred sideways vector. */
export function path(line: P[], step: number, z?: number[]) {
  const p: P[] = [], h: number[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); if (z) h.push(z[i] + (z[i + 1] - z[i]) * t); }
  }
  p.push(line[line.length - 1]); if (z) h.push(z[z.length - 1]);
  const side = p.map((_, i): P => {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(p.length - 1, i + 1)], u = unit(a, b) ?? unit(b, c) ?? [1, 0], v = unit(b, c) ?? u, mx = u[0] + v[0], my = u[1] + v[1], L = Math.hypot(mx, my) || 1, t: P = [mx / L, my / L];
    const k = Math.min(1.6, 1 / Math.max(0.3, t[0] * v[0] + t[1] * v[1])); return [-t[1] * k, t[0] * k];
  });
  return { p, side, h };
}
const unit = (a: P, b: P): P | null => { const x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y); return L < 1e-6 ? null : [x / L, y / L]; };

/** A flat strip draped on the ground. Round caps hide the joints between road segments. */
export function ribbon(m: Mesher, line: P[], w: number, y: Ground, caps = true, step = 10) {
  const { p, side } = path(line, step), s = m.count;
  p.forEach((q, i) => { for (const k of [1, -1]) { const e: P = [q[0] + (side[i][0] * w * k) / 2, q[1] + (side[i][1] * w * k) / 2]; m.vert(e[0], y(e), -e[1], 0, 1, 0, (k * w) / 2, i); } });
  for (let i = 0; i + 1 < p.length; i++) { const a = s + i * 2; m.idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  if (caps) for (const e of [p[0], p[p.length - 1]]) { const c = m.vert(e[0], y(e), -e[1], 0, 1, 0, 0, 0), N = 10; for (let i = 0; i <= N; i++) { const t = (i / N) * 2 * Math.PI, q: P = [e[0] + (Math.cos(t) * w) / 2, e[1] + (Math.sin(t) * w) / 2]; m.vert(q[0], y(q), -q[1], 0, 1, 0, w / 2, 0); if (i) m.idx.push(c, c + i, c + i + 1); } }
}

/** A solid box-section beam along a deck: `lo`/`hi` are offsets from the deck surface, `o` the sideways offset. */
export function beam(m: Mesher, d: Deck, w: number, lo: number, hi: number, ground: Ground, o = 0) {
  const { p, side, h } = path(d.line, 12, d.z), N = p.length, s = m.count;
  const c = p.map((q, i) => { const y = ground(q) + h[i], L: P = [q[0] + side[i][0] * (o + w / 2), q[1] + side[i][1] * (o + w / 2)], R: P = [q[0] + side[i][0] * (o - w / 2), q[1] + side[i][1] * (o - w / 2)]; return { L, R, a: Math.max(y + lo, ground(q) - 0.5), b: y + hi, n: side[i] }; });
  for (const { L, R, a, b, n } of c) {
    m.vert(L[0], b, -L[1], 0, 1, 0); m.vert(R[0], b, -R[1], 0, 1, 0);
    m.vert(L[0], a, -L[1], n[0], 0, -n[1]); m.vert(L[0], b, -L[1], n[0], 0, -n[1]);
    m.vert(R[0], a, -R[1], -n[0], 0, n[1]); m.vert(R[0], b, -R[1], -n[0], 0, n[1]);
    m.vert(L[0], a, -L[1], 0, -1, 0); m.vert(R[0], a, -R[1], 0, -1, 0);
  }
  for (let i = 0; i + 1 < N; i++) { const a = s + i * 8, b = a + 8; m.idx.push(a, a + 1, b + 1, a, b + 1, b, a + 2, a + 3, b + 3, a + 2, b + 3, b + 2, a + 5, a + 4, b + 4, a + 5, b + 4, b + 5, a + 7, a + 6, b + 6, a + 7, b + 6, b + 7); }
}

/** A pipe through points [east, height, north]. `end` is the radius at the far end as a share of the start, so a short one makes an arrowhead. */
export function tube(m: Mesher, p: [number, number, number][], r: number, sides = 8, end = 1) {
  if (p.length < 2) return; const s = m.count, n = p.length;
  p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / L, sz = (b[0] - a[0]) / L, R = r * (1 + (end - 1) * (i / (n - 1))); for (let k = 0; k < sides; k++) { const t = ((k + 0.5) / sides) * 2 * Math.PI, c = Math.cos(t), y = Math.sin(t); m.vert(q[0] + sx * c * R, q[1] + y * R, -(q[2] + sz * c * R), sx * c, y, -sz * c); } });
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < sides; k++) { const a = s + i * sides + k, b = s + i * sides + ((k + 1) % sides); m.idx.push(a, b + sides, a + sides, a, b, b + sides); }
}

/** The ground itself: a disc that follows the terrain, with a cut edge like a physical site model. */
export function disc(radius: number, ground: Ground, o: { skirt?: number; lift?: number } = {}) {
  const A = 96, Rn = Math.max(12, Math.round(radius / 12)), pos: number[] = [0, ground([0, 0]) + (o.lift ?? 0), 0], uv: number[] = [0.5, 0.5], idx: number[] = [];
  for (let r = 1; r <= Rn; r++) for (let a = 0; a < A; a++) { const t = (a / A) * 2 * Math.PI, q = (r / Rn) * radius, p: P = [Math.cos(t) * q, Math.sin(t) * q]; pos.push(p[0], ground(p) + (o.lift ?? 0), -p[1]); uv.push(0.5 + p[0] / radius / 2, 0.5 + p[1] / radius / 2); }
  const at = (r: number, a: number) => (r ? 1 + (r - 1) * A + (a % A) : 0);
  for (let a = 0; a < A; a++) { idx.push(0, at(1, a), at(1, a + 1)); for (let r = 1; r < Rn; r++) idx.push(at(r, a), at(r + 1, a), at(r + 1, a + 1), at(r, a), at(r + 1, a + 1), at(r, a + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function skirt(radius: number, ground: Ground, bottom: number) {
  const m = new Mesher(), A = 192;
  for (let a = 0; a <= A; a++) { const t = (a / A) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), p: P = [c * radius, s * radius]; m.vert(p[0], bottom, -p[1], c, 0, -s); m.vert(p[0], ground(p), -p[1], c, 0, -s); if (a) { const k = m.count - 4; m.quad(k, k + 2, k + 3, k + 1); } }
  return m.build();
}

/** A broad, uneven crown made of two shells of leaf cards around a shaded, leafy core. Normals point out from the middle, so it shades as one soft mass. */
export function crown(seed: number) {
  let n = seed * 9301 + 7; const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647), pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], C = new THREE.Vector3(0, 0.6, 0);
  const shade = (v: THREE.Vector3) => 0.62 + 0.5 * Math.min(1, Math.max(0, (v.y - 0.3) / 0.65)), push = (v: THREE.Vector3, o: THREE.Vector3, u: number, w: number, k = 1) => { const c = shade(v) * k; pos.push(v.x, v.y, v.z); nor.push(o.x, o.y, o.z); col.push(c, c, c * 0.95); uv.push(u, w); };
  const core = new THREE.IcosahedronGeometry(0.3, 1).getAttribute("position"), v = new THREE.Vector3(), corner = [[0.2, 0.2], [0.8, 0.2], [0.5, 0.8]];
  for (let i = 0; i < core.count; i++) { v.fromBufferAttribute(core, i); const o = v.clone().normalize(), k = 1 + 0.16 * Math.sin(o.x * 9 + seed) * Math.cos(o.z * 8 + o.y * 7); v.set(v.x * k, v.y * 0.72 * k, v.z * k).add(C); push(v, o, corner[i % 3][0], corner[i % 3][1], 0.55); }
  const N = 58, IN = 30;
  for (let j = 0; j < N + IN; j++) {
    const deep = j >= N, i = deep ? j - N : j, y = 1 - (2 * (i + 0.5)) / (deep ? IN : N), t = i * 2.39996 + rnd() * 0.5, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r), lump = (0.34 + 0.1 * Math.sin(t * 2 + seed) * r + rnd() * 0.07) * (deep ? 0.8 : 1), c = new THREE.Vector3(d.x * lump, d.y * lump * 0.74, d.z * lump).add(C);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.1)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rnd() * 6.28)), s = 0.155 + rnd() * 0.05;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * s, b * s, 0).applyQuaternion(q).add(c)), o = d.clone().setY(d.y + 0.25).normalize(), k = (0.86 + rnd() * 0.26) * (deep ? 0.74 : 1);
    for (const m of [0, 1, 2, 0, 2, 3]) push(P[m], o, m === 1 || m === 2 ? 1 : 0, m > 1 ? 1 : 0, k);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, z] of [["position", pos, 3], ["normal", nor, 3], ["color", col, 3], ["uv", uv, 2]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); return g;
}
/** A spray of leaves, drawn once. White, so each tree tints it. The centre is solid for the crown's core. */
/** A trunk that widens at the ground and splits into limbs inside the crown. One unit high, about one unit thick; the caller stretches it. */
export function trunkShape() {
  const pos: number[] = [], nor: number[] = [], tube = (a: number[], b: number[], ra: number, rb: number, n: number) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), x = new THREE.Vector3(0, 0, 1).cross(d).normalize(), y = d.clone().cross(x), at = (c: THREE.Vector3, r: number, k: number) => { const o = x.clone().multiplyScalar(Math.cos((k / n) * 6.2832)).addScaledVector(y, Math.sin((k / n) * 6.2832)); return [c.clone().addScaledVector(o, r), o] as const; }; for (let k = 0; k < n; k++) { const [p, o] = at(A, ra, k), [q, u] = at(A, ra, k + 1), [r, v] = at(B, rb, k + 1), [s, w] = at(B, rb, k); for (const [g, h] of [[p, o], [q, u], [r, v], [p, o], [r, v], [s, w]]) { pos.push(g.x, g.y, g.z); nor.push(h.x, h.y, h.z); } } };
  tube([0, -0.5, 0], [0, -0.38, 0], 1.25, 0.8, 7); tube([0, -0.38, 0], [0, 0.22, 0], 0.8, 0.56, 7); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4, r = 4.6 + (i % 2) * 1.6; tube([0, 0.16 + i * 0.012, 0], [Math.cos(a) * r, 0.62 + (i % 2) * 0.12, Math.sin(a) * r], 0.42, 0.14, 4); } tube([0, 0.2, 0], [0.3, 0.85, 0.2], 0.52, 0.2, 5);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return g;
}
export function leafTexture() {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d")!; let n = 77; const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647); x.translate(N / 2, N / 2);
  for (let i = 0; i < 190; i++) { const a = rnd() * 6.283, r = Math.pow(rnd(), 0.62) * N * 0.43, l = 190 + rnd() * 65; x.save(); x.rotate(a); x.translate(r, 0); x.rotate((rnd() - 0.5) * 2.4); x.fillStyle = `rgb(${l},${l},${l})`; x.beginPath(); x.ellipse(0, 0, 13 + rnd() * 6, 5 + rnd() * 3, 0, 0, 6.283); x.fill(); x.restore(); }
  x.fillStyle = "#e6e6e6"; x.beginPath(); x.arc(0, 0, 13, 0, 6.283); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const relative = (s: SiteModel): Ground => { const z = s.elevation([0, 0]); return (p) => s.elevation(p) - z; };
