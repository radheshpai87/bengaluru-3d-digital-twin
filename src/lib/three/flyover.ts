import { Decks, depth, type Post } from "../geo/decks";
import type { P } from "../geo/geometry";
import type { Ground } from "./geometry";
import { Shape } from "./mesher";

/** A deck rests on solid, walled fill until it is this high. Beyond that it stands on pillars. */
const FILL = 2.9, RAIL = 0.92, KERB = 0.42;
type Cut = [side: number, up: number][];
interface At { p: P; n: P; y: number; z: number; w: number; s: number; fill: boolean; /** Another deck at the same height carries on from this edge, so there is no wall. */ open: [left: boolean, right: boolean]; /** Half the way to a twin track. */ twin: [left: number, right: number] }
export interface Flyover { concrete: Shape; tar: Shape; marks: Shape; /** Track bed. */ bed: Shape; rails: Shape; stripes: Map<string, Shape>; shade: Shape; /** Where a lamp can stand: on the outer edge, with the way to the road. */ lamps: { at: P; in: P; z: number }[] }
const ramp = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sweeps an outline along the deck. The outline goes round so that its outer side is on the left hand: over the top from right to left, then down. */
function sweep(m: Shape, a: At[], cut: (q: At, i: number) => Cut) {
  const c = a.map(cut), K = c[0].length; if (a.length < 2) return;
  for (let j = 0; j + 1 < K; j++) { const s = m.count; a.forEach((q, i) => { const [l0, v0] = c[i][j], [l1, v1] = c[i][j + 1], L = Math.hypot(l1 - l0, v1 - v0) || 1, nl = -(v1 - v0) / L, nv = (l1 - l0) / L; for (const [l, v] of [c[i][j], c[i][j + 1]]) m.vert(q.p[0] + q.n[0] * l, q.y + v, -(q.p[1] + q.n[1] * l), q.n[0] * nl, nv, -q.n[1] * nl); }); for (let i = 0; i + 1 < a.length; i++) { const k = s + i * 2; m.idx.push(k, k + 2, k + 3, k, k + 3, k + 1); } }
}
/** Closes an open end. `way` is 1 at the far end and -1 at the near one. */
function lid(m: Shape, q: At, cut: Cut, way: 1 | -1) { const f: P = [q.n[1] * way, -q.n[0] * way], s = m.count; for (const [l, v] of cut) m.vert(q.p[0] + q.n[0] * l, q.y + v, -(q.p[1] + q.n[1] * l), f[0], 0, -f[1]); const K = cut.length, tri = (a: number, b: number, c: number) => (way > 0 ? m.idx.push(s + a, s + c, s + b) : m.idx.push(s + a, s + b, s + c)); for (let i = 0; i < K - 2 - i; i++) { tri(i, i + 1, K - 2 - i); tri(i, K - 2 - i, K - 1 - i); } /* across, row by row: the outline narrows inwards, so a fan would leave it */ }
/** Splits a deck wherever `on` changes, and calls back for each stretch where it holds. Neighbouring stretches share a point. */
function stretches(a: At[], on: (x: At, y: At) => boolean, f: (part: At[], first: number, last: number) => void) { let s = -1; for (let i = 0; i < a.length; i++) { const k = i + 1 < a.length && on(a[i], a[i + 1]); if (k && s < 0) s = i; if (!k && s >= 0) { f(a.slice(s, i + 1), s, i); s = -1; } } }

const road = (q: At): Cut => { const h = q.w / 2, D = depth("road", q.w), a = h * 0.64, b = h * 0.5; return [[h, 0], [h, -0.3], [a, -0.62], [b, -D], [-b, -D], [-a, -0.62], [-h, -0.3], [-h, 0]]; };
const fill = (q: At): Cut => { const h = q.w / 2, d = -q.z - 0.7; return [[h, 0], [h, Math.max(d, -0.34)], [h - 0.16, Math.max(d, -0.34)], [h - 0.16, d], [-h + 0.16, d], [-h + 0.16, Math.max(d, -0.34)], [-h, Math.max(d, -0.34)], [-h, 0]]; };
/** Two tracks side by side share one box, so each draws its half up to the middle. */
const track = (q: At): Cut => { const h = q.w / 2, [l, r] = q.twin, D = -2; return [l ? [l, 0] : [h, 0], l ? [l, D] : [h, -0.34], l ? [l, D] : [h * 0.6, -0.72], l ? [l, D] : [h * 0.4, D], r ? [-r, D] : [-h * 0.4, D], r ? [-r, D] : [-h * 0.6, -0.72], r ? [-r, D] : [-h, -0.34], r ? [-r, 0] : [-h, 0]]; };
const slab = (q: At): Cut => { const h = q.w / 2; return [[-h, 0], [h, 0], [h, -0.4], [-h, -0.4], [-h, 0]]; };

/** Every elevated road, track and footbridge, with the pillars under them. `bold` colours the track itself, so a line can be told from far above. */
export function flyover(decks: Decks, posts: Post[], ground: Ground, o: { bold?: boolean } = {}): Flyover {
  const out: Flyover = { concrete: new Shape(), tar: new Shape(), marks: new Shape(), bed: new Shape(), rails: new Shape(), stripes: new Map(), shade: new Shape(), lamps: [] }, { concrete, tar, marks, bed, rails, shade } = out, stripe = (c: string) => { let m = out.stripes.get(c); if (!m) out.stripes.set(c, (m = new Shape())); return m; };
  for (const [me, sp] of decks.spans.entries()) {
    const L = sp.line, N = L.length; let s = 0;
    const a: At[] = L.map((p, i) => { const b = L[Math.max(0, i - 1)], c = L[Math.min(N - 1, i + 1)], D = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, n: P = [-(c[1] - b[1]) / D, (c[0] - b[0]) / D]; if (i) s += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]); return { p, n, y: ground(p) + sp.z[i], z: sp.z[i], w: sp.w[i], s, fill: sp.fill[i] > 0, open: [false, false], twin: [0, 0] }; });
    if (sp.k === "road" || sp.k === "metro") for (const q of a) for (const e of [0, 1] as const) {
      const k = e ? -1 : 1, edge: P = [q.p[0] + q.n[0] * k * (q.w / 2 - 0.25), q.p[1] + q.n[1] * k * (q.w / 2 - 0.25)]; q.open[e] = decks.near(edge, 13).some((h) => h.s !== me && decks.spans[h.s].k === sp.k && Math.abs(h.z - q.z) < 1.1 && h.d < h.w / 2 - 0.1);
      if (sp.k === "metro") { const t = decks.near(q.p, 6.4).find((h) => h.s !== me && decks.spans[h.s].k === "metro" && Math.abs(h.z - q.z) < 0.7 && h.d > 2.4 && Math.abs(h.dir[0] * q.n[1] - h.dir[1] * q.n[0]) > 0.96 && (h.dir[0] * q.n[1] - h.dir[1] * q.n[0] > 0 ? -h.off : h.off) * k > 0); if (t) { q.twin[e] = t.d / 2 + 0.12; /* a little over the middle, so no light shows between the halves */ q.open[e] = true; } }
    }
    // a wall that would stop for one step only flickers, so short openings close
    for (const e of [0, 1]) for (let i = 1; i + 1 < N; i++) if (a[i].open[e] && !a[i - 1].open[e] && !a[i + 1].open[e]) a[i].open[e] = false;
    if (sp.k === "rail") { girders(out, a); continue; }
    const body = sp.k === "road" ? road : sp.k === "metro" ? track : slab, solid = (x: At, y: At) => sp.k === "road" && ((x.fill && y.fill) || Math.max(x.z, y.z) < FILL);
    stretches(a, (x, y) => !solid(x, y), (part) => { sweep(concrete, part, body); lid(concrete, part[0], body(part[0]), -1); lid(concrete, part[part.length - 1], body(part[part.length - 1]), 1); });
    stretches(a, solid, (part) => { sweep(concrete, part, fill); lid(concrete, part[0], fill(part[0]), -1); lid(concrete, part[part.length - 1], fill(part[part.length - 1]), 1); });
    stretches(a, (x, y) => x.z + y.z > 1.6, (part) => sweep(shade, part, (q) => [[-q.w * 0.5, 0.12 - q.z], [q.w * 0.5, 0.12 - q.z]]));
    if (sp.k === "foot") { skywalk(out, a, ground, stripe("#7fa3b3")); continue; }
    // the wall on each edge: wide at the foot, narrow on top, and it sinks away where a ramp meets the street
    for (const e of [0, 1] as const) stretches(a, (x, y) => !(x.open[e] && y.open[e]) && !(sp.k === "metro" && (x.open[e] || y.open[e])), (part, first, last) => {
      const from = part[0].s, to = part[part.length - 1].s; if (sp.k === "road" && to - from < 45 && (first > 0 || last < N - 1)) return; // a few metres of wall between two joining roads is only in the way
      const top = (q: At) => (sp.k === "metro" ? 1.05 : RAIL * ramp(q.z, 0.25, 0.9) * (first > 0 ? ramp(q.s - from, -3, 8) : 1) * (last < N - 1 ? ramp(to - q.s, -3, 8) : 1)), cut = (q: At): Cut => { const h = q.w / 2, t = top(q), c: Cut = sp.k === "metro" ? [[h - 0.2, 0], [h - 0.2, t], [h, t], [h, 0]] : [[h - KERB, 0], [h - 0.32, t * 0.28], [h - 0.2, t], [h, t], [h, 0]]; return e ? c.map(([l, v]): [number, number] => [-l, v]).reverse() : c; };
      sweep(concrete, part, cut); lid(concrete, part[0], cut(part[0]), -1); lid(concrete, part[part.length - 1], cut(part[part.length - 1]), 1);
      if (sp.k === "metro" && (o.bold || !sp.building)) sweep(stripe(sp.color), part, (q) => { const h = q.w / 2 + 0.03, c: Cut = [[h - 0.26, 1.07], [h, 1.07], [h, 0.62]]; return e ? c.map(([l, v]): [number, number] => [-l, v]).reverse() : c; });
    });
    if (sp.k === "metro") {
      sweep(concrete, a, (q) => [[-(q.twin[1] || q.w / 2), 0], [q.twin[0] || q.w / 2, 0]]); if (sp.building) continue; // not open yet: the bare viaduct, without track
      sweep(o.bold ? stripe(sp.color) : bed, a, (q) => [[-(q.twin[1] || q.w / 2 - 0.2), 0.04], [q.twin[0] || q.w / 2 - 0.2, 0.04]]);
      if (!o.bold) for (const k of [-0.72, 0.72]) sweep(rails, a, () => [[k - 0.07, 0.04], [k - 0.07, 0.22], [k + 0.07, 0.22], [k + 0.07, 0.04]]); continue;
    }
    sweep(tar, a, (q) => [[-q.w / 2 + (q.open[1] ? 0 : KERB), 0.02], [q.w / 2 - (q.open[0] ? 0 : KERB), 0.02]]);
    const strip = (part: At[], l: (q: At) => number, w = 0.15) => sweep(marks, part, (q) => [[l(q) - w / 2, 0.045], [l(q) + w / 2, 0.045]]);
    for (const e of [0, 1] as const) stretches(a, (x, y) => !x.open[e] && !y.open[e] && Math.min(x.z, y.z) > 0.3, (part) => strip(part, (q) => (e ? -1 : 1) * (q.w / 2 - KERB - 0.35)));
    // lanes are dashed, three metres on and six off, and stop where another road joins
    const total = a[N - 1].s, at = (d: number): At => { let i = 0; while (i + 2 < N && a[i + 1].s < d) i++; const x = a[i], y = a[i + 1], t = (d - x.s) / (y.s - x.s || 1), f = (u: number, v: number) => u + (v - u) * t; return { ...x, p: [f(x.p[0], y.p[0]), f(x.p[1], y.p[1])], n: [f(x.n[0], y.n[0]), f(x.n[1], y.n[1])], y: f(x.y, y.y), z: f(x.z, y.z), w: f(x.w, y.w), s: d, open: [x.open[0] || y.open[0], x.open[1] || y.open[1]] }; };
    for (let d = 3; d + 3 < total; d += 9) { const x = at(d), y = at(d + 3), n = Math.max(1, Math.round((x.w - 1.2) / 3.4)); for (let k = 1; k < n; k++) { const l = (q: At) => (k / n - 0.5) * (q.w - 2 * KERB - 0.7), hit = [x, y].some((q) => decks.near([q.p[0] + q.n[0] * l(q), q.p[1] + q.n[1] * l(q)], 13).some((h) => h.s !== me && h.s < me && decks.spans[h.s].k === "road" && Math.abs(h.z - q.z) < 1.1 && h.d < h.w / 2)); if (!hit) strip([x, y], l); } }
    for (let d = 14, k = 0; d < total - 6; d += 30, k++) { const q = at(d), e = q.open[k % 2] ? 1 - (k % 2) : k % 2; if (q.z < 1.2 || q.open[e]) continue; const f = e ? -1 : 1, l = f * (q.w / 2 - 0.12); out.lamps.push({ at: [q.p[0] + q.n[0] * l, q.p[1] + q.n[1] * l], in: [-q.n[0] * f, -q.n[1] * f], z: q.z + RAIL }); }
  }
  for (const t of posts) pillar(concrete, t, ground);
  return out;
}

const between = (a: At[], d: number): At => { let i = 0; while (i + 2 < a.length && a[i + 1].s < d) i++; const x = a[i], y = a[i + 1], t = Math.max(0, Math.min(1, (d - x.s) / (y.s - x.s || 1))), f = (u: number, v: number) => u + (v - u) * t; return { ...x, p: [f(x.p[0], y.p[0]), f(x.p[1], y.p[1])], n: [f(x.n[0], y.n[0]), f(x.n[1], y.n[1])], y: f(x.y, y.y), z: f(x.z, y.z), w: f(x.w, y.w), s: d }; };
/** An upright, `l` to the left of the middle. */
function column(m: Shape, q: At, l: number, r: number, from: number, to: number, K = 10) { const s = m.count, c: P = [q.p[0] + q.n[0] * l, q.p[1] + q.n[1] * l]; for (let k = 0; k <= K; k++) { const t = ((k + 0.5) / K) * 2 * Math.PI, x = Math.cos(t), z = Math.sin(t); m.vert(c[0] + x * r, from, -c[1] + z * r, x, 0, z); m.vert(c[0] + x * r, to, -c[1] + z * r, x, 0, z); if (k) { const i = s + k * 2; m.idx.push(i - 2, i - 1, i + 1, i - 2, i + 1, i); } } }
const bar = (l: number, v: number, w: number, h: number): Cut => [[l - w / 2, v], [l - w / 2, v + h], [l + w / 2, v + h], [l + w / 2, v], [l - w / 2, v]];
/** A footbridge: steps up, a level walk under a light roof, and columns where the two meet. The route is mapped, its looks are typical for the city. */
function skywalk(o: Flyover, a: At[], ground: Ground, roof: Shape) {
  const climbs = (x: At, y: At) => Math.abs(y.z - x.z) > 0.18 * (y.s - x.s), side = (q: At) => q.w / 2 - 0.08;
  for (const k of [-1, 1]) for (const v of [0.55, 1.1]) sweep(o.rails, a, (q) => bar(k * side(q), v, 0.07, 0.07));
  stretches(a, (x, y) => !climbs(x, y), (part) => {
    sweep(o.concrete, part, slab); for (const [q, w] of [[part[0], -1], [part[part.length - 1], 1]] as const) lid(o.concrete, q, slab(q).slice(1), w); const L = part[part.length - 1].s, S = part[0].s; if (part[0].z < 2.6 && part[part.length - 1].z < 2.6) return;
    sweep(roof, part, (q) => { const h = q.w / 2 + 0.3; return [[-h, 2.5], [-h * 0.55, 2.84], [0, 2.95], [h * 0.55, 2.84], [h, 2.5], [h, 2.44], [h * 0.55, 2.78], [0, 2.89], [-h * 0.55, 2.78], [-h, 2.44], [-h, 2.5]]; });
    const n = Math.max(1, Math.round((L - S) / 3.2)); for (let i = 0; i <= n; i++) { const q = between(part, S + ((L - S) * i) / n); for (const k of [-1, 1]) column(o.rails, q, k * side(q), 0.05, q.y, q.y + 2.62, 6); }
    const legs = Math.max(1, Math.ceil((L - S) / 45)); for (let i = 0; i <= legs; i++) { const q = between(part, S + 0.7 + ((L - S - 1.4) * i) / legs), g = ground(q.p); if (q.z > 2.6) for (const k of q.w > 2.4 ? [-1, 1] : [0]) column(o.concrete, q, k * (q.w / 2 - 0.45), 0.28, g - 0.5, q.y - 0.38); }
  });
  stretches(a, climbs, (part) => { for (let i = 0; i + 1 < part.length; i++) { const x = part[i], y = part[i + 1], n = Math.max(1, Math.round(Math.abs(y.z - x.z) / 0.18)); for (let k = 0; k < n; k++) { const u = between(part, x.s + ((y.s - x.s) * k) / n), v = between(part, x.s + ((y.s - x.s) * (k + 1)) / n), top = Math.max(u.y, v.y), step = [{ ...u, y: top }, { ...v, y: top }], c = (q: At): Cut => { const h = q.w / 2; return [[-h, 0], [h, 0], [h, -0.42], [-h, -0.42], [-h, 0]]; }; sweep(o.concrete, step, c); lid(o.concrete, step[0], c(step[0]).slice(1), -1); lid(o.concrete, step[1], c(step[1]).slice(1), 1); } } });
}
/** A railway bridge: the track lies between two steel plate girders with ribs. */
function girders(o: Flyover, a: At[]) { if (a[a.length - 1].s > 160) return; /* that long, it is a raised line and not a bridge */
  for (const k of [-1, 1]) { const l = (q: At) => k * (q.w / 2 - 0.1); sweep(o.rails, a, (q) => bar(l(q), -0.5, 0.1, 1.7)); for (const v of [-0.3, 1.2]) sweep(o.rails, a, (q) => bar(l(q), v, 0.42, 0.09)); for (const [q, w] of [[a[0], -1], [a[a.length - 1], 1]] as const) lid(o.rails, q, bar(l(q), -0.5, 0.42, 1.79).slice(0, 4), w); const L = a[a.length - 1].s; for (let d = 1; d < L; d += 2) { const q = between(a, d), e = between(a, Math.min(L, d + 0.08)); sweep(o.rails, [q, e], (x) => bar(l(x), -0.3, 0.36, 1.5)); } }
}

/** A round column and, above it, a cap that widens to hold the girders. */
function pillar(m: Shape, t: Post, ground: Ground) {
  const n: P = [-t.dir[1], t.dir[0]], g = ground(t.at), top = g + t.top, wide = t.hi - t.lo, R = t.metro ? 0.9 : Math.min(1.05, 0.72 + wide * 0.04), H = Math.min(1.5, 0.75 + wide * 0.07, t.top * 0.4), half = R * 0.92, at = (l: number, f: number, y: number) => [t.at[0] + n[0] * l + t.dir[0] * f, y, -(t.at[1] + n[1] * l + t.dir[1] * f)] as const;
  const a = Math.min(...t.legs) - R * 1.1, b = Math.max(...t.legs) + R * 1.1, lo = Math.min(t.lo, a), hi = Math.max(t.hi, b), face: [number, number][] = [[lo, 0], [lo, -H * 0.4], [a, -H], [b, -H], [hi, -H * 0.4], [hi, 0]];
  for (const f of [-1, 1]) { const s = m.count; for (const [l, v] of face) m.vert(...at(l, f * half, top + v), t.dir[0] * f, 0, -t.dir[1] * f); for (let i = 1; i + 1 < face.length; i++) if (f < 0) m.idx.push(s, s + i + 1, s + i); else m.idx.push(s, s + i, s + i + 1); }
  for (let i = 0; i < face.length; i++) { const [l0, v0] = face[i], [l1, v1] = face[(i + 1) % face.length], L = Math.hypot(l1 - l0, v1 - v0) || 1, nl = (v1 - v0) / L, nv = -(l1 - l0) / L, s = m.count; for (const [l, v, f] of [[l0, v0, -1], [l0, v0, 1], [l1, v1, 1], [l1, v1, -1]]) m.vert(...at(l, f * half, top + v), n[0] * nl, nv, -n[1] * nl); m.idx.push(s, s + 2, s + 1, s, s + 3, s + 2); }
  for (const l of t.legs) { const s = m.count, K = 14, c: P = [t.at[0] + n[0] * l, t.at[1] + n[1] * l], y0 = ground(c) - 0.6; for (let k = 0; k <= K; k++) { const q = (k / K) * 2 * Math.PI, x = Math.cos(q), z = Math.sin(q); m.vert(c[0] + x * R, y0, -c[1] + z * R, x, 0, z); m.vert(c[0] + x * R, top - H + 0.02, -c[1] + z * R, x, 0, z); if (k) { const i = s + k * 2; m.idx.push(i - 2, i - 1, i + 1, i - 2, i + 1, i); } } }
}
