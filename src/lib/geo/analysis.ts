import { bbox, insidePoly, pointSeg, type P, type Ring } from "./geometry";

/**
 * Site analyses worked out from the model itself. Everything is a square grid over the site circle:
 * row 0 is the north edge, column 0 the west edge. Pure functions, run in a worker.
 * Heights are only as good as the building and tree data, and nothing outside the circle is known.
 */
export interface Input {
  radius: number; n: number; ground: Float32Array; // n x n ground heights, metres
  buildings: { rings: Ring[]; h: number; /** Counted as homes when people are shared out. */ home?: boolean }[]; trees: { at: P; h: number; r: number }[];
  roads: { line: P[]; w: number; walk: boolean; drive: boolean }[];
}
export interface Sun { az: number; alt: number; weight: number } // radians, clockwise from north
export interface Surface { n: number; cell: number; R: number; ground: Float32Array; top: Float32Array; owner: Int32Array }

export const floorsOf = (h: number) => Math.max(1, Math.round(h / 3.2));
export const at = (n: number, R: number, r: number, c: number): P => [-R + ((c + 0.5) * 2 * R) / n, R - ((r + 0.5) * 2 * R) / n];
const span = (n: number, R: number, b: readonly number[]) => { const s = (2 * R) / n, k = (v: number) => Math.max(0, Math.min(n - 1, v)); return [k(Math.floor((R - b[3]) / s)), k(Math.ceil((R - b[1]) / s)), k(Math.floor((b[0] + R) / s)), k(Math.ceil((b[2] + R) / s))]; };

/** Ground, then buildings, then tree crowns. `owner` is the building on each cell, or -1. */
export function surface(i: Input): Surface {
  const { n, radius: R } = i, top = i.ground.slice(), owner = new Int32Array(n * n).fill(-1);
  i.buildings.forEach((b, k) => {
    const [r0, r1, c0, c1] = span(n, R, bbox(b.rings[0])); let base = Infinity; const cells: number[] = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (insidePoly(at(n, R, r, c), b.rings)) { const q = r * n + c; cells.push(q); base = Math.min(base, i.ground[q]); }
    for (const q of cells) { top[q] = Math.max(top[q], base + b.h); owner[q] = k; }
  });
  for (const t of i.trees) {
    const w = t.h * (0.62 + 0.28 * t.r) * 0.42, [r0, r1, c0, c1] = span(n, R, [t.at[0] - w, t.at[1] - w, t.at[0] + w, t.at[1] + w]);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const p = at(n, R, r, c), q = r * n + c; if (owner[q] < 0 && Math.hypot(p[0] - t.at[0], p[1] - t.at[1]) <= w) top[q] = Math.max(top[q], i.ground[q] + t.h); }
  }
  return { n, cell: (2 * R) / n, R, ground: i.ground, top, owner };
}

/** Height of the shadow over each cell for one sun position. A point is shaded when it lies below this. */
export function shade(s: Surface, sun: Sun, out = new Float32Array(s.n * s.n)) {
  const { n, top } = s, e = Math.sin(sun.az), v = -Math.cos(sun.az), byRow = Math.abs(v) >= Math.abs(e), major = byRow ? v : e, dir = Math.sign(major) || 1, lat = (byRow ? e : v) / Math.abs(major), drop = Math.tan(sun.alt) * Math.hypot(1, lat) * s.cell, NONE = -1e4;
  const a = byRow ? n : 1, b = byRow ? 1 : n, shift = Math.floor(lat), f = lat - shift; // a steps along the sun's main axis, b across it
  for (let k = 0; k < n; k++) {
    const i = dir > 0 ? n - 1 - k : k, p = i + dir;
    for (let j = 0; j < n; j++) {
      const q = i * a + j * b; if (p < 0 || p >= n) { out[q] = NONE; continue; }
      const j0 = j + shift, j1 = j0 + 1, A = j0 >= 0 && j0 < n ? p * a + j0 * b : -1, B = j1 >= 0 && j1 < n ? p * a + j1 * b : -1;
      const x = A < 0 ? NONE : Math.max(top[A], out[A]), y = B < 0 ? NONE : Math.max(top[B], out[B]); out[q] = (f ? x * (1 - f) + y * f : x) - drop;
    }
  }
  return out;
}
/** Sum of sun weights reaching open ground. Cells under a building are NaN. */
export function sunlight(s: Surface, suns: Sun[]) {
  const t = new Float32Array(s.n * s.n), S = new Float32Array(s.n * s.n);
  for (const sun of suns) { shade(s, sun, S); for (let i = 0; i < t.length; i++) if (S[i] <= s.ground[i] + 0.5) t[i] += sun.weight; }
  for (let i = 0; i < t.length; i++) if (s.owner[i] >= 0) t[i] = NaN;
  return t;
}
/** Share of the direct sun that reaches each flat roof, 0 to 1. NaN where a building is smaller than one cell. */
export function roofs(s: Surface, suns: Sun[], count: number) {
  const got = new Float64Array(count), cells = new Float64Array(count), S = new Float32Array(s.n * s.n); let all = 0;
  for (let i = 0; i < s.owner.length; i++) if (s.owner[i] >= 0) cells[s.owner[i]]++;
  for (const sun of suns) { all += sun.weight; shade(s, sun, S); for (let i = 0; i < S.length; i++) { const k = s.owner[i]; if (k >= 0 && S[i] <= s.top[i] + 0.3) got[k] += sun.weight; } }
  return Float32Array.from(got, (g, k) => (cells[k] && all ? g / cells[k] / all : NaN));
}
/** Sky view factor: the part of the sky dome a person on the ground can see. 1 is an open field. */
export function skyView(s: Surface) {
  const { n, top, ground, owner, cell } = s, out = new Float32Array(n * n), steps = [1, 2, 3, 4, 6, 8, 11, 15, 21, 29, 40, 55], A = 16;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const q = r * n + c; if (owner[q] >= 0) { out[q] = NaN; continue; } const eye = ground[q] + 1.5; let open = 0;
    for (let a = 0; a < A; a++) {
      const t = (a / A) * 2 * Math.PI, dx = Math.cos(t), dy = Math.sin(t); let m = 0;
      for (const d of steps) { const y = Math.round(r + dy * d), x = Math.round(c + dx * d); if (x < 0 || y < 0 || x >= n || y >= n) break; const k = (top[y * n + x] - eye) / (d * cell); if (k > m) m = k; }
      open += 1 / (1 + m * m); // cos² of the horizon angle
    }
    out[q] = open / A;
  }
  return out;
}
/** Floor area ratio in squares of about `size` metres: storeys over ground, counted cell by cell. `floors` has one entry per building. */
export function density(s: Surface, floors: number[], size = 50) {
  const m = Math.max(4, Math.round((2 * s.R) / size)), sum = new Float64Array(m * m), tot = new Float64Array(m * m), full = (s.n / m) ** 2;
  for (let r = 0; r < s.n; r++) for (let c = 0; c < s.n; c++) { if (Math.hypot(...at(s.n, s.R, r, c)) > s.R) continue; const k = Math.floor((r * m) / s.n) * m + Math.floor((c * m) / s.n), o = s.owner[r * s.n + c]; tot[k]++; if (o >= 0) sum[k] += floors[o]; }
  return { m, far: Float32Array.from(sum, (v, k) => (tot[k] > full * 0.5 ? v / tot[k] : NaN)) };
}

export function paintRoads(n: number, R: number, roads: { line: P[]; w: number }[], min: number) {
  const on = new Uint8Array(n * n);
  for (const { line, w } of roads) for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], h = Math.max(w / 2, min), [r0, r1, c0, c1] = span(n, R, [Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, Math.max(a[0], b[0]) + h, Math.max(a[1], b[1]) + h]);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!on[r * n + c] && pointSeg(at(n, R, r, c), a, b) <= h) on[r * n + c] = 1;
  }
  return on;
}
/** Land enclosed by streets. label 0 is street or outside; `whole` is false for blocks cut by the edge of the circle. */
export function blocks(i: Pick<Input, "radius" | "roads">, n = 512) {
  const R = i.radius, s = (2 * R) / n, road = paintRoads(n, R, i.roads.filter((r) => r.drive), s * 0.8), label = new Int32Array(n * n), list: { area: number; whole: boolean }[] = [], st: number[] = [];
  const out = (q: number) => Math.hypot(...at(n, R, Math.floor(q / n), q % n)) > R - s;
  for (let q0 = 0; q0 < n * n; q0++) {
    if (road[q0] || label[q0] || out(q0)) continue; const id = list.length + 1, b = { area: 0, whole: true }; st.push(q0); label[q0] = id;
    while (st.length) { const q = st.pop()!, r = Math.floor(q / n), c = q % n; b.area += s * s; for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) { if (y < 0 || x < 0 || y >= n || x >= n) { b.whole = false; continue; } const k = y * n + x; if (road[k] || label[k]) continue; if (out(k)) { b.whole = false; continue; } label[k] = id; st.push(k); } }
    list.push(b);
  }
  return { n, label, list };
}
/** Walking distance along streets from the street nearest the middle. Pieces that cannot be reached inside the circle get Infinity. */
export function walk(i: Pick<Input, "radius" | "roads">, n = 512) {
  const R = i.radius, s = (2 * R) / n, use = i.roads.filter((r) => r.walk), on = paintRoads(n, R, use, s * 0.75), d = new Float32Array(n * n).fill(Infinity); let start = -1, m = Infinity;
  for (let q = 0; q < n * n; q++) if (on[q]) { const k = Math.hypot(...at(n, R, Math.floor(q / n), q % n)); if (k > R) on[q] = 0; else if (k < m) { m = k; start = q; } }
  // buckets half a cell wide: every step costs more than one bucket, so each bucket is settled when reached
  if (start >= 0) {
    const B: number[][] = [[start]], w = s / 2; d[start] = 0;
    for (let b = 0; b < B.length; b++) for (const q of B[b] ?? []) { if (Math.floor(d[q] / w) !== b) continue; const r = Math.floor(q / n), c = q % n; for (let y = Math.max(0, r - 1); y <= Math.min(n - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(n - 1, c + 1); x++) { const k = y * n + x; if (!on[k] || k === q) continue; const v = d[q] + (x !== c && y !== r ? s * Math.SQRT2 : s); if (v < d[k] - 1e-4) { d[k] = v; (B[Math.floor(v / w)] ??= []).push(k); } } }
  }
  const out: { a: P; b: P; w: number; d: number }[] = [];
  for (const { line, w } of use) for (let j = 0; j + 1 < line.length; j++) {
    const a = line[j], b = line[j + 1], N = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)), p = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let k = 0; k < N; k++) { const mid = p((k + 0.5) / N), c = Math.floor((mid[0] + R) / s), r = Math.floor((R - mid[1]) / s); if (c < 0 || r < 0 || c >= n || r >= n || Math.hypot(...mid) > R) continue; out.push({ a: p(k / N), b: p((k + 1) / N), w, d: d[r * n + c] }); }
  }
  return out;
}
/** Steepness in per cent from a grid of ground heights. */
export function slope(z: Float32Array, n: number, cell: number) {
  const o = new Float32Array(n * n), g = (r: number, c: number) => z[Math.max(0, Math.min(n - 1, r)) * n + Math.max(0, Math.min(n - 1, c))];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const w = (Math.min(n - 1, c + 1) - Math.max(0, c - 1)) * cell, h = (Math.min(n - 1, r + 1) - Math.max(0, r - 1)) * cell; o[r * n + c] = Math.hypot((g(r, c + 1) - g(r, c - 1)) / w, (g(r + 1, c) - g(r - 1, c)) / h) * 100; }
  return o;
}

export type Job = { job: "shadow" | "sunlight" | "roofs"; suns: Sun[] } | { job: "sky" | "density" | "homes" | "blocks" | "walk" };
export interface Results { shadow: Float32Array; sunlight: Float32Array; roofs: Float32Array; sky: Float32Array; density: ReturnType<typeof density>; homes: ReturnType<typeof density>; blocks: ReturnType<typeof blocks>; walk: ReturnType<typeof walk> }
/** Owns the site for one worker, so the surface is built once. */
export function analyst(i: Input) {
  let s: Surface | undefined; const S = () => (s ??= surface(i));
  return (j: Job): Results[keyof Results] => {
    switch (j.job) {
      case "shadow": case "sunlight": return sunlight(S(), j.suns);
      case "roofs": return roofs(S(), j.suns, i.buildings.length);
      case "sky": return skyView(S());
      case "density": return density(S(), i.buildings.map((b) => floorsOf(b.h)));
      case "homes": return density(S(), i.buildings.map((b) => (b.home ? floorsOf(b.h) : 0)), 70);
      case "blocks": return blocks(i); case "walk": return walk(i);
    }
  };
}
