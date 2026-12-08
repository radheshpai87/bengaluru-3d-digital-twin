import type { P } from "./geometry";
import type { Deck, Pier } from "./site";

/** One flyover or viaduct from end to end. Width can change along the way, where a ramp joins or a lane is added. Heights are above the ground below. */
export interface Span { k: Deck["k"]; color: string; building: boolean; line: P[]; z: number[]; w: number[]; /** 1 where it stands on a solid bank and not on pillars. */ fill: number[] }
const TOUCH = 1.1, TURN = 0.76, STEP = 6;
const len = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]), dir = (a: P, b: P): P => { const L = len(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };

const done = new WeakMap<Deck[], Span[]>();
/** The map stores a flyover as many short pieces. Pieces that carry on from each other become one smooth deck, so there are no kinks, gaps or ends in between. */
export function joinDecks(all: Deck[]): Span[] {
  const was = done.get(all); if (was) return was; const out: Span[] = [];
  for (const k of ["metro", "road", "foot", "rail"] as const) {
    const D = all.filter((d) => d.k === k && d.line.length > 1 && d.line.length === d.z.length), ends = D.flatMap((d, i) => { const n = d.line.length; return [{ i, e: 0, p: d.line[0], z: d.z[0], to: dir(d.line[1], d.line[0]) }, { i, e: 1, p: d.line[n - 1], z: d.z[n - 1], to: dir(d.line[n - 2], d.line[n - 1]) }]; });
    const cell = new Map<string, number[]>(), at = (p: P, a = 0, b = 0) => `${Math.floor(p[0] / 4) + a},${Math.floor(p[1] / 4) + b}`; ends.forEach((x, j) => { const c = at(x.p), l = cell.get(c); if (l) l.push(j); else cell.set(c, [j]); });
    const pairs: [number, number, number][] = []; ends.forEach((x, j) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cell.get(at(x.p, a, b)) ?? []) { const y = ends[q]; if (q <= j || y.i === x.i || len(x.p, y.p) > TOUCH || Math.abs(x.z - y.z) > 0.9 || (k === "metro" && D[x.i].color !== D[y.i].color)) continue; const c = -(x.to[0] * y.to[0] + x.to[1] * y.to[1]); if (c > TURN) pairs.push([c - Math.abs(D[x.i].w - D[y.i].w) * 0.004, j, q]); } });
    // where three meet, the two that run straightest are one road and the third joins it
    const mate = new Map<number, number>(); for (const [, a, b] of pairs.sort((a, b) => b[0] - a[0])) if (!mate.has(a) && !mate.has(b)) { mate.set(a, b); mate.set(b, a); }
    const used = new Set<number>(); const walk = (i0: number, e0: number) => { const line: P[] = [], z: number[] = [], w: number[] = [], fill: number[] = []; let i = i0, e = e0; while (!used.has(i)) { used.add(i); const d = D[i], n = d.line.length; for (let j = 0; j < n; j++) { const q = e ? n - 1 - j : j; if (!j && line.length) { w[w.length - 1] = (w[w.length - 1] + d.w) / 2; if (d.fill) fill[fill.length - 1] = 1; continue; } line.push(d.line[q]); z.push(d.z[q]); w.push(d.w); fill.push(d.fill ? 1 : 0); } const next = mate.get(i * 2 + (e ? 0 : 1)); if (next === undefined) break; i = next >> 1; e = next & 1; } if (line.length > 1) out.push(smooth({ k, color: D[i0].color, building: D[i0].building, line, z, w, fill })); };
    D.forEach((_, i) => { for (const e of [0, 1]) if (!used.has(i) && !mate.has(i * 2 + e)) walk(i, e); }); D.forEach((_, i) => { if (!used.has(i)) walk(i, 0); }); // what is left runs in a ring
  }
  done.set(all, out); return out;
}
/** Rounds the corners of a surveyed line, then follows it in short steps. The ends stay where they are, because other decks meet them there. */
function smooth(s: Span): Span {
  let v = s.line.map((p, i) => [p[0], p[1], s.z[i], s.w[i], s.fill[i]]).filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.3); if (v.length < 2) return s; const end = v.length - 1;
  if (s.k !== "foot") { for (const t of [0.5, -0.53, 0.5, -0.53, 0.5, -0.53]) v = v.map((q, i) => (i && i < end ? q.map((x, j) => x + ((v[i - 1][j] + v[i + 1][j]) / 2 - x) * (j < 2 ? t : j < 4 ? Math.max(0, t) : 0)) : q)); /* in and out again: kinks go, but a curve keeps its radius */ for (const i of [0, end]) if (s.k === "road" && v[i][2] < 0.7) v[i] = [v[i][0], v[i][1], 0.26, v[i][3], v[i][4]]; }
  const o: number[][] = []; for (let i = 0; i < end; i++) { const a = v[Math.max(0, i - 1)], b = v[i], c = v[i + 1], d = v[Math.min(end, i + 2)], n = s.k === "foot" ? 1 : Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / STEP)); for (let q = 0; q < n; q++) { const t = q / n; o.push(b.map((x, j) => (j > 1 ? x + (c[j] - x) * t : 0.5 * (2 * x + (c[j] - a[j]) * t + (2 * a[j] - 5 * x + 4 * c[j] - d[j]) * t * t + (3 * x - a[j] - 3 * c[j] + d[j]) * t ** 3)))); } } o.push(v[end]);
  return { ...s, line: o.map((q): P => [q[0], q[1]]), z: o.map((q) => q[2]), w: o.map((q) => q[3]), fill: o.map((q) => (q[4] > 0.99 ? 1 : 0)) };
}
/** The parts of a deck inside a circle, cut exactly at its edge. */
export function cutSpan(s: Span, R: number): Span[] {
  const out: Span[] = []; let cur: Span | null = null; const put = (p: P, z: number, w: number, f: number) => { cur ??= { ...s, line: [], z: [], w: [], fill: [] }; cur.line.push(p); cur.z.push(z); cur.w.push(w); cur.fill.push(f); }, close = () => { if (cur && cur.line.length > 1) out.push(cur); cur = null; };
  for (let i = 0; i < s.line.length; i++) { const p = s.line[i], r = Math.hypot(...p) - R, q = s.line[i - 1], b = i ? Math.hypot(...q) - R : 0; if (i && r > 0 !== b > 0) { const t = b / (b - r), m: P = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]; put(m, s.z[i - 1] + (s.z[i] - s.z[i - 1]) * t, s.w[i - 1] + (s.w[i] - s.w[i - 1]) * t, Math.min(s.fill[i], s.fill[i - 1])); if (r > 0) close(); } if (r <= 0) put(p, s.z[i], s.w[i], s.fill[i]); }
  close(); return out;
}

export interface Hit { s: number; /** Nearest point along the deck: segment and share of it. */ i: number; t: number; d: number; /** Signed: how far to the left of the deck's middle. */ off: number; z: number; w: number; dir: P }
/** Finds decks near a point. */
export class Decks {
  private cell = new Map<number, [number, number][]>();
  constructor(readonly spans: Span[]) { spans.forEach((s, n) => { for (let i = 0; i + 1 < s.line.length; i++) { const a = s.line[i], b = s.line[i + 1], seen = new Set<number>(); for (let t = 0; t <= 2; t++) { const k = Math.floor((a[0] + ((b[0] - a[0]) * t) / 2) / 16) * 65536 + Math.floor((a[1] + ((b[1] - a[1]) * t) / 2) / 16); if (seen.has(k)) continue; seen.add(k); const l = this.cell.get(k); if (l) l.push([n, i]); else this.cell.set(k, [[n, i]]); } } }); }
  /** The nearest point of every deck within `r` metres, at most 14. */
  near(p: P, r: number): Hit[] {
    const best = new Map<number, Hit>(), X = Math.floor(p[0] / 16), Y = Math.floor(p[1] / 16);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [n, i] of this.cell.get((X + a) * 65536 + Y + b) ?? []) {
      const s = this.spans[n], A = s.line[i], B = s.line[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2)), ex = p[0] - A[0] - dx * t, ey = p[1] - A[1] - dy * t, d = Math.hypot(ex, ey); if (d > r || d >= (best.get(n)?.d ?? Infinity)) continue; const L = Math.sqrt(L2);
      best.set(n, { s: n, i, t, d, off: (dx * ey - dy * ex) / L, z: s.z[i] + (s.z[i + 1] - s.z[i]) * t, w: s.w[i] + (s.w[i + 1] - s.w[i]) * t, dir: [dx / L, dy / L] });
    } return [...best.values()];
  }
}

/** Tells whether a mapped road is itself a flyover, or climbs to one: then it runs along the very line the deck was made from, not just under it. */
export function roadOnDeck(all: Deck[]): (p: P, along: P) => boolean { const D = new Decks(all.filter((d) => d.k === "road").map((d) => ({ ...d, w: d.line.map(() => d.w), fill: d.line.map(() => 0) }))); return (p, along) => D.near(p, 0.9).some((h) => Math.abs(h.dir[0] * along[0] + h.dir[1] * along[1]) > 0.96); }
/** Depth of the girder below the road or track. */
export const depth = (k: Deck["k"], w: number) => (k === "metro" ? 2 : k === "foot" ? 0.4 : Math.max(1.15, Math.min(1.9, w * 0.155)));
/** A pillar under one deck, or under two that run side by side. Offsets are sideways from `at`, to the left of `dir`. */
export interface Post { at: P; dir: P; top: number; lo: number; hi: number; legs: number[]; metro: boolean }
/** Places the known pillars under the decks they carry. Ones we spaced ourselves move to the middle, and go where they would stand on a road below. */
export function placePosts(piers: Pier[], decks: Decks): Post[] {
  const out: Post[] = [], crowd = (p: P, z: number) => out.some((q) => len(q.at, p) < 9 && Math.abs(q.top - z) < 2.5);
  for (const p of [...piers].sort((a, b) => Number(a.generated) - Number(b.generated))) {
    const k = p.metro ? "metro" : "road", all = decks.near(p.at, 13), mine = all.filter((h) => decks.spans[h.s].k === k && h.d < Math.max(5, h.w / 2 + 1.2)); if (!mine.length) continue;
    const m = mine.reduce((a, b) => (Math.abs(b.z - p.h - 1.6) + b.d * 0.15 < Math.abs(a.z - p.h - 1.6) + a.d * 0.15 ? b : a)), s = decks.spans[m.s], n: P = [-m.dir[1], m.dir[0]], c: P = [p.at[0] - n[0] * m.off, p.at[1] - n[1] * m.off]; let lo = -m.w * 0.27, hi = m.w * 0.27, w = m.w, top = m.z;
    for (const h of decks.near(c, 11)) { const q = decks.spans[h.s], par = Math.abs(h.dir[0] * m.dir[0] + h.dir[1] * m.dir[1]); if (h.s === m.s || q.k !== s.k || par < 0.94 || Math.abs(h.z - m.z) > 0.8 || h.d - Math.abs(h.off) > 0.5) continue; /* the last test: it has already ended here */ const e = -(h.dir[0] * m.dir[0] + h.dir[1] * m.dir[1] > 0 ? 1 : -1) * h.off; lo = Math.min(lo, e - h.w * 0.27); hi = Math.max(hi, e + h.w * 0.27); w = Math.max(w, h.w); top = Math.min(top, h.z); }
    const roof = top - depth(s.k, w); if (roof < 2.2 || crowd(c, roof)) continue; const mid = p.generated ? (lo + hi) / 2 : Math.max(lo + 0.9, Math.min(hi - 0.9, m.off)), legs = hi - lo > 11.5 ? [lo + (hi - lo) * 0.2, hi - (hi - lo) * 0.2] : [mid];
    if (p.generated && legs.some((l) => decks.near([c[0] + n[0] * l, c[1] + n[1] * l], 12).some((h) => h.z < top - 2.5 && h.d < h.w / 2 + 1))) continue;
    out.push({ at: c, dir: m.dir, top: roof, lo, hi, legs, metro: p.metro });
  } return out;
}
