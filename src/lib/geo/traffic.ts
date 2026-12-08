import type { P } from "./geometry";
import type { Hour } from "./hours";

/**
 * Traffic inside one site circle, vehicle by vehicle. The streets, one-way rules and signals are mapped; the vehicles are simulated.
 * Each driver keeps a distance from the one ahead (the Intelligent Driver Model), stops at red, and waits when the next street is full.
 * Nobody publishes counts for these streets, so the pace and number of vehicles are tuned until the main roads run at the city speed TomTom measured for that hour.
 */
/** Registered vehicles in Bengaluru, 2026: 86 lakh two-wheelers, 27.7 lakh cars and cabs, 3.8 lakh autos. Buses are added at 1%. */
export const KINDS = [
  { id: "bike", label: "Two-wheelers", share: 0.724, len: 1.9, accel: 2.2, pace: 1.1 }, { id: "car", label: "Cars and cabs", share: 0.234, len: 4.1, accel: 1.5, pace: 1 },
  { id: "auto", label: "Autos", share: 0.032, len: 2.7, accel: 1.1, pace: 0.8 }, { id: "bus", label: "Buses", share: 0.01, len: 11, accel: 0.9, pace: 0.8 },
] as const;
export const CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "unknown"] as const;
const WIDTH = [15, 14, 12.5, 10.5, 8, 5.5, 5.5, 5.5, 4, 5.5], FREE = [60, 50, 45, 40, 32, 24, 20, 14, 12, 14].map((k) => k / 3.6), PULL = [14, 14, 10, 7, 4, 1, 0.5, 0.25, 0.12, 0.15], BASE = [34, 34, 34, 30, 22, 7, 4, 2, 1, 1];
export const MAIN = 4; // tertiary and above

export interface Street { c: number; /** 1 along the points, -1 against, 0 both ways. */ one: number; /** Height above ground at each point, for flyovers. */ y: number[]; line: P[]; a: string; b: string }
export interface Network { radius: number; streets: Street[]; signals: P[] }
interface Link { i: number; street: number; c: number; pts: P[]; y: number[]; cum: number[]; L: number; lanes: number; half: number; mid: number; from: number; to: number; back: number; stop: number; v0: number; cars: Vehicle[][]; seen: number; ema: number }
interface Node { in: number[]; out: number[]; edge: boolean; signal: number; hold: number; since: number; until: number; wide: number }
interface Vehicle { k: number; id: number; link: number; lane: number; sub: number; s: number; v: number; next: number; nlane: number; wait: number; prev: number; pace: number; seed: number; jump: boolean; gap: number }
export interface Stats { vehicles: number; kinds: number[]; kmh: number; jammed: number; minutes: number; removed: number; /** The measured speed it is steering towards. */ target: number }

const LOST = 4, ROOM = 1.2;
const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const len = (p: P[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

/** Join pieces that meet end to end with no choice to make, so queues are not cut into crumbs. */
export function merge(streets: Street[]): Street[] {
  const at = new Map<string, number[]>(), live = streets.map((s) => ({ ...s })), dead = new Set<number>(), put = (k: string, i: number) => { const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }; live.forEach((s, i) => { put(s.a, i); put(s.b, i); });
  for (const [k, l] of at) { const u = l.filter((i) => !dead.has(i)); if (u.length !== 2 || u[0] === u[1] || k.startsWith("rim")) continue; const x = live[u[0]], y = live[u[1]]; if (x.c !== y.c || x.a === x.b || y.a === y.b) continue; const flip = (s: Street): Street => ({ ...s, one: -s.one, line: [...s.line].reverse(), y: [...s.y].reverse(), a: s.b, b: s.a }), A = x.b === k ? x : flip(x), B = y.a === k ? y : flip(y); if (A.one !== B.one || A.a === B.b) continue; live[u[0]] = { c: A.c, one: A.one, line: [...A.line, ...B.line.slice(1)], y: [...A.y, ...B.y.slice(1)], a: A.a, b: B.b }; dead.add(u[1]); const far = at.get(B.b); if (far) far.splice(far.indexOf(u[1]), 1, u[0]); }
  return live.filter((s, i) => !dead.has(i) && len(s.line) > 0.5);
}

export class Traffic {
  readonly links: Link[] = []; readonly streets: Street[]; readonly lights: { at: P; link: number; y: number }[] = []; time = 0; list: Vehicle[] = [];
  private nodes: Node[] = []; private axis: number[] = []; private demand = 1; private pace = 0.8; private slow = 0; private target = 4; private share = 1; private cycle = 120; private rand: () => number; private ids = 0; private free: number[] = []; private doors: number[] = []; private removed = 0; private cap: number; private main: boolean;
  constructor(readonly net: Network, hour: Hour, o: { cap?: number; seed?: number } = {}) {
    this.rand = rng(o.seed ?? 7); this.cap = o.cap ?? 2600; this.aim(hour); this.streets = merge(net.streets);
    const id = new Map<string, number>(), node = (k: string) => { let i = id.get(k); if (i === undefined) { id.set(k, (i = this.nodes.length)); this.nodes.push({ in: [], out: [], edge: k.startsWith("rim"), signal: -1, hold: -1, since: 0, until: 0, wide: 0 }); } return i; }, spot: P[] = [];
    this.streets.forEach((s, k) => {
      const a = node(s.a), b = node(s.b), w = WIDTH[s.c], both = s.one === 0, half = both ? w / 2 : w, lanes = Math.max(1, Math.floor(half / 2.9)); spot[a] = s.line[0]; spot[b] = s.line[s.line.length - 1]; for (const n of [a, b]) this.nodes[n].wide = Math.max(this.nodes[n].wide, w);
      const add = (pts: P[], y: number[], from: number, to: number) => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const i = this.links.length; this.links.push({ i, street: k, c: s.c, pts, y, cum, L: cum[cum.length - 1], lanes, half, mid: both ? half / 2 : 0, from, to, back: -1, stop: 0, v0: FREE[s.c], cars: Array.from({ length: lanes }, () => []), seen: 0, ema: FREE[s.c] }); this.nodes[from].out.push(i); this.nodes[to].in.push(i); return i; }; // India drives on the left
      const f = s.one >= 0 ? add(s.line, s.y, a, b) : -1, r = s.one <= 0 ? add([...s.line].reverse(), [...s.y].reverse(), b, a) : -1; if (f >= 0 && r >= 0) { this.links[f].back = r; this.links[r].back = f; }
    });
    // signals mapped close together work one junction
    const group: P[][] = []; for (const p of net.signals) { const g = group.find((q) => q.some((x) => Math.hypot(x[0] - p[0], x[1] - p[1]) < 45)); if (g) g.push(p); else group.push([p]); }
    this.nodes.forEach((n, i) => { if (n.in.length + n.out.length < 3 || n.edge) return; n.signal = group.findIndex((g) => g.some((p) => Math.hypot(p[0] - spot[i][0], p[1] - spot[i][1]) < 28)); });
    this.axis = group.map((_, g) => { let best = 99, a = 0; for (const l of this.links) if (this.nodes[l.to].signal === g && this.nodes[l.from].signal !== g && l.c < best) { best = l.c; a = this.heading(l, l.L); } return a; });
    for (const l of this.links) { const n = this.nodes[l.to]; l.stop = n.edge || n.in.length + n.out.length < 3 ? 0 : Math.min(l.L * 0.4, n.wide * 0.5 + 1.5); if (this.lit(l)) { const p = this.place(l, l.L - l.stop, l.half / 2 + l.mid + 0.8); this.lights.push({ at: [p[0], p[1]], link: l.i, y: p[2] }); } if (this.nodes[l.from].edge) this.doors.push(l.i); }
    this.main = this.links.some((l) => l.c <= MAIN); this.seed();
  }
  /** Signals turn over faster on empty roads. Real timings are not published, so both lengths are typical ones. */
  private aim(h: Hour) { this.target = h.kmh / 3.6; this.share = h.share; this.cycle = 60 + 60 * Math.min(1, h.share * 1.5); }
  /** Another hour: thin the streets out or fill them up to match, at once. */
  setHour(h: Hour) { this.aim(h); const want = this.need(), n = this.list.length; if (n > want * 1.08 + 5) while (this.list.length > want) this.drop(this.list[Math.floor(this.rand() * this.list.length)]); else if (n < want * 0.92 - 5) this.seed(); }
  /** Positions changed while nobody was looking: do not glide from the old ones. */
  cut() { for (const x of this.list) x.jump = true; }
  private lit(l: Link) { const a = this.nodes[l.to].signal; return a >= 0 && this.nodes[l.from].signal !== a && l.L > 8; }
  private heading(l: Link, s: number) { const i = this.seg(l, s), a = l.pts[i], b = l.pts[i + 1]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }
  private seg(l: Link, s: number) { let i = 0; while (i + 2 < l.cum.length && l.cum[i + 1] < s) i++; return i; }
  /** Point on a link, `left` metres to the left of its middle line: [east, north, height, heading]. */
  private place(l: Link, s: number, left: number): [number, number, number, number] { const i = this.seg(l, s), a = l.pts[i], b = l.pts[i + 1], d = l.cum[i + 1] - l.cum[i] || 1, t = (s - l.cum[i]) / d, ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d; return [a[0] + (b[0] - a[0]) * t - uy * left, a[1] + (b[1] - a[1]) * t + ux * left, l.y[i] + (l.y[i + 1] - l.y[i]) * Math.max(0, Math.min(1, t)), Math.atan2(uy, ux)]; }
  green(i: number) { const l = this.links[i], g = this.nodes[l.to].signal; if (g < 0) return true; const CYCLE = this.cycle, t = (this.time + g * 37) % CYCLE, d = Math.abs(Math.sin(this.heading(l, l.L) - this.axis[g])) > 0.707, split = CYCLE * 0.55; return d ? t > split + LOST && t < CYCLE - LOST : t < split - LOST + LOST / 2; }

  // ---------------------------------------------------------------- drivers
  private pickKind(c: number) { const r = this.rand(); let a = 0; for (let k = 0; k < KINDS.length; k++) { a += KINDS[k].share; if (r < a) return k === 3 && c > MAIN ? 1 : k; } return 0; }
  private choose(from: Link): number { const n = this.nodes[from.to]; if (!n.out.length) return -1; const h = this.heading(from, from.L), w = n.out.map((i) => { const l = this.links[i]; if (i === from.back) return n.out.length > 1 ? 0 : 1; const t = Math.cos(this.heading(l, 0) - h); return PULL[l.c] * (t > 0.7 ? 2.4 : t < -0.6 ? 0.05 : 1) * (1 - 0.6 * Math.min(1, this.crowd(l))); }); let r = this.rand() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0 && w[i] > 0) return n.out[i]; return n.out.find((i) => i !== from.back) ?? n.out[0]; }
  private crowd(l: Link) { let a = 0; for (const q of l.cars) for (const v of q) a += v.k ? KINDS[v.k].len + 2 : 1.9; return a / (l.L * l.lanes); }
  private make(l: Link, lane: number, s: number, v: number) { const k = this.pickKind(l.c), id = this.free.pop() ?? this.ids++, x: Vehicle = { k, id, link: l.i, lane, sub: this.rand() < 0.5 ? 0 : 1, s, v, next: -1, nlane: 0, wait: 0, prev: -1, pace: KINDS[k].pace * (0.88 + this.rand() * 0.24), seed: this.rand(), jump: true, gap: 99 }; this.plan(x, l); this.list.push(x); const q = l.cars[lane]; let i = q.length; while (i > 0 && q[i - 1].s < s) i--; q.splice(i, 0, x); return x; }
  private plan(x: Vehicle, l: Link) { x.next = this.nodes[l.to].edge ? -1 : this.choose(l); if (x.next >= 0) { const n = this.links[x.next]; let b = 0, m = Infinity; n.cars.forEach((q, i) => { const c = q.length + Math.abs(i / n.lanes - x.lane / l.lanes) * 2; if (c < m) { m = c; b = i; } }); x.nlane = b; } }
  private want(l: Link) { return (l.L * l.lanes * BASE[l.c] * (l.c <= MAIN ? this.demand : Math.min(1.6, this.demand)) * this.share) / 1000; }
  private need() { return Math.min(this.cap, this.links.reduce((a, l) => a + this.want(l), 0)); }
  private seed() { for (const l of this.links) for (let n = this.want(l) - l.cars.reduce((a, q) => a + q.length, 0); n > 0 && this.list.length < this.cap; n--) { if (n < 1 && this.rand() > n) break; const lane = Math.floor(this.rand() * l.lanes), s = this.rand() * Math.max(0, l.L - l.stop - 1); if (l.cars[lane].every((v) => Math.abs(v.s - s) > 13)) this.make(l, lane, s, l.v0 * 0.4); } }
  private drop(x: Vehicle) { const q = this.links[x.link].cars[x.lane], i = q.indexOf(x); if (i >= 0) q.splice(i, 1); const j = this.list.indexOf(x); if (j >= 0) { this.list[j] = this.list[this.list.length - 1]; this.list.pop(); } this.free.push(x.id); }
  /** Two-wheelers ride two to a lane. Everything else needs the whole lane. */
  private meets(a: Vehicle, b: Vehicle) { return a.k !== 0 || b.k !== 0 || a.sub === b.sub; }
  private ahead(x: Vehicle, q: Vehicle[], i: number): Vehicle | null { for (let j = i - 1; j >= 0 && j > i - 8; j--) if (this.meets(x, q[j])) return q[j]; return null; }
  private last(x: Vehicle, q: Vehicle[]): Vehicle | null { for (let j = q.length - 1; j >= 0 && j > q.length - 6; j--) if (this.meets(x, q[j])) return q[j]; return null; }

  private fits(x: Vehicle) { const z = this.last(x, this.links[x.next].cars[x.nlane]); return !z || z.v >= 2 || z.s - KINDS[z.k].len >= KINDS[x.k].len + ROOM; }
  /** May this driver cross the junction now? */
  private go(x: Vehicle, l: Link): boolean {
    const n = this.nodes[l.to]; if (n.in.length + n.out.length < 3) return true;
    if (!this.fits(x)) return false; // do not block the box
    if (n.signal >= 0) return this.lit(l) ? this.green(l.i) : true;
    if (n.hold !== l.i) { if (n.hold >= 0 && this.time < n.until) return false; } else if (this.time - n.since > 9 && n.in.some((i) => i !== l.i && this.links[i].cars.some((q) => q[0] && q[0].wait > 3 && q[0].next >= 0 && this.links[i].L - this.links[i].stop - q[0].s < 4 && this.fits(q[0])))) return false; // a long queue lets the others have a turn
    if (x.wait < 7) for (const i of n.in) { const o = this.links[i]; if (i === l.i || i === this.links[x.next].back || o.c >= l.c) continue; for (const q of o.cars) { const f = q[0]; if (f && f.v > 2 && o.L - f.s < f.v * 2.5 + 6) return false; } } // give way to a bigger road, but not for ever
    return true;
  }
  step(dt: number) {
    this.time += dt; const gone: Vehicle[] = [], cross: Vehicle[] = [];
    for (const l of this.links) for (const q of l.cars) for (let i = 0; i < q.length; i++) {
      const x = q[i], K = KINDS[x.k], v0 = l.v0 * x.pace * (l.c <= MAIN ? this.pace : 0.8), f = this.ahead(x, q, i); let gap = 200, dv = 0; if (f) { gap = f.s - KINDS[f.k].len - x.s; dv = x.v - f.v; }
      const line = l.L - l.stop - x.s; if (x.next >= 0 && line < 45) { const ok = line < -0.5 || this.go(x, l); if (!ok) { if (Math.max(0, line) < gap) { gap = Math.max(0, line); dv = x.v; } } else if (!f) { const m = this.links[x.next], z = this.last(x, m.cars[x.nlane]); if (z) { const g = l.L - x.s + z.s - KINDS[z.k].len; if (g < gap) { gap = g; dv = x.v - z.v; } } if (line < 3 && this.nodes[l.to].signal < 0) { const n = this.nodes[l.to]; if (n.in.length + n.out.length > 2) { if (n.hold !== l.i || this.time > n.until + 1) n.since = this.time; n.hold = l.i; n.until = this.time + 1.1; } } } }
      x.gap = gap; const s = 1 + Math.max(0, x.v * 0.85 + (x.v * dv) / (2 * Math.sqrt(K.accel * 2.4))), a = K.accel * (1 - (x.v / v0) ** 4 - (s / Math.max(0.15, gap)) ** 2); let v = Math.max(0, x.v + Math.max(-8, a) * dt); if (gap < 200) v = Math.min(v, Math.max(0, gap - 0.25) / dt); x.v = v; x.s += v * dt; x.wait = v < 0.4 ? x.wait + dt : 0;
      l.ema += (v - l.ema) * Math.min(0.2, dt / (14 + 2 * q.length)); l.seen = this.time; if (x.s >= l.L) (x.next < 0 ? gone : cross).push(x); else if (x.wait > 6 && x.next >= 0 && line < 5 && this.rand() < dt * 0.25 && !this.fits(x)) this.plan(x, l); // the way ahead is full: turn another way
      else if (x.wait > 150 && (line > 5 || x.next < 0 || !this.fits(x))) { gone.push(x); this.removed++; } // a knot nobody can leave
    }
    for (const x of gone) this.drop(x);
    for (const x of cross) { const l = this.links[x.link], m = this.links[x.next], q = l.cars[x.lane], i = q.indexOf(x); q.splice(i, 1); x.s = Math.min(x.s - l.L, m.L - 0.01); const z = this.last(x, m.cars[x.nlane]); if (z) x.s = Math.max(0, Math.min(x.s, z.s - KINDS[z.k].len - 0.2)); x.prev = l.i; x.link = m.i; x.lane = x.nlane; this.plan(x, m); const t = m.cars[x.lane]; let j = t.length; while (j > 0 && t[j - 1].s < x.s) j--; t.splice(j, 0, x); }
    for (const l of this.links) { for (const q of l.cars) for (let i = 1; i < q.length; i++) for (let j = i; j > 0 && q[j - 1].s < q[j].s; j--) [q[j - 1], q[j]] = [q[j], q[j - 1]]; if (this.time - l.seen > 1) l.ema += (l.v0 - l.ema) * Math.min(1, dt / 40); if (l.lanes > 1 && this.rand() < dt * 0.5) this.shift(l); }
    this.feed(dt);
  }
  /** Move over when the next lane is clearly better. */
  private shift(l: Link) { const k = Math.floor(this.rand() * l.lanes), q = l.cars[k]; if (!q.length) return; const x = q[Math.floor(this.rand() * q.length)]; if (x.gap > 14 || x.v > l.v0 * 0.6 || l.L - l.stop - x.s < 12) return; for (const j of [k - 1, k + 1]) { const t = l.cars[j]; if (!t) continue; let front = 99, rear = 99; for (const o of t) if (this.meets(x, o)) { if (o.s >= x.s) front = Math.min(front, o.s - KINDS[o.k].len - x.s); else rear = Math.min(rear, x.s - KINDS[x.k].len - o.s); } if (front > x.gap + 6 && rear > 3) { q.splice(q.indexOf(x), 1); x.lane = j; let i = t.length; while (i > 0 && t[i - 1].s < x.s) i--; t.splice(i, 0, x); return; } } }
  private clock = 0;
  /** Let vehicles in at the edge, and steer their number until main roads run at the measured speed. */
  private feed(dt: number) {
    this.clock += dt; if (this.clock > 8) { this.clock = 0; const v = this.speed(); this.slow = this.slow ? this.slow * 0.8 + v * 0.2 : v; if (this.main && v > 0) { const e = Math.max(-0.5, Math.min(0.5, 1 - this.slow / this.target)); this.pace = Math.max(0.45, Math.min(1, this.pace * (1 + 0.12 * e))); if (this.pace >= 1 && e > 0) this.demand = Math.max(0.2, this.demand * (1 - 0.035 * e)); else if (this.pace <= 0.62 && e < 0) this.demand = Math.min(3, this.demand * (1 - 0.08 * e)); else if (this.pace > 0.9 && this.demand > 0.5) this.demand *= 0.994; } }
    let need = this.need() - this.list.length; if (!this.doors.length) return; const w = this.doors.map((i) => PULL[this.links[i].c] * this.links[i].lanes), W = w.reduce((a, b) => a + b, 0);
    for (let t = 0; t < 12 && need > 0; t++) { let r = this.rand() * W, i = 0; while (i + 1 < w.length && (r -= w[i]) > 0) i++; const l = this.links[this.doors[i]], k = Math.floor(this.rand() * l.lanes), z = l.cars[k][l.cars[k].length - 1]; if (z && z.s - KINDS[z.k].len < 4) continue; this.make(l, k, 0, Math.min(l.v0 * 0.6, z ? z.v + 1 : 99)); need--; }
  }
  /** Distance covered per second by everyone on main roads, which is how travel time per kilometre is measured. */
  speed() { let a = 0, n = 0; for (const x of this.list) if (!this.main || this.links[x.link].c <= MAIN) { a += x.v; n++; } return n ? a / n : 0; }
  run(seconds: number, dt = 0.25) { for (let t = 0; t < seconds; t += dt) this.step(dt); }
  stats(): Stats { const kinds = [0, 0, 0, 0]; let still = 0; for (const x of this.list) { kinds[x.k]++; if (x.v < 1.4) still++; } return { vehicles: this.list.length, kinds, kmh: this.speed() * 3.6, jammed: this.list.length ? still / this.list.length : 0, minutes: this.time / 60, removed: this.removed, target: this.target * 3.6 }; }
  /** Speed on each street now, as a share of its free speed; the slower direction counts. NaN where nobody has driven. */
  flow(): Float32Array { const o = new Float32Array(this.streets.length).fill(NaN); for (const l of this.links) if (l.seen > 0) { const r = Math.min(1, l.ema / (l.v0 * 0.9)); o[l.street] = Number.isNaN(o[l.street]) ? r : Math.min(o[l.street], r); } return o; }
  facing(i: number) { const l = this.links[i]; return this.heading(l, l.L); }
  /** Six numbers per slot: east, north, height, heading, kind (or -1 for empty) and 1 when it has just appeared. */
  snapshot(out = new Float32Array(this.ids * 6)) {
    for (let i = 4; i < out.length; i += 6) out[i] = -1;
    for (const x of this.list) {
      const l = this.links[x.link], W = l.half / l.lanes, side = l.mid + l.half / 2 - W * (x.lane + 0.5) + (x.k ? 0 : (x.sub ? 1 : -1) * W * 0.24 + (x.seed - 0.5) * 0.35), mid = Math.max(0, x.s - KINDS[x.k].len / 2); let [e, n, y, h] = this.place(l, mid, side);
      if (x.prev >= 0 && mid < 9) { const p = this.links[x.prev], w = p.half / p.lanes, [a, b, c, g] = this.place(p, p.L, p.mid + p.half / 2 - w * (Math.min(p.lanes - 1, Math.floor((x.lane / l.lanes) * p.lanes)) + 0.5)), t = mid / 9, u = t * t * (3 - 2 * t); let d = h - g; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.hypot(a - e, b - n) < 22) { const q = mid * 0.5; e = (a + Math.cos(g) * q) * (1 - u) + e * u; n = (b + Math.sin(g) * q) * (1 - u) + n * u; y = c * (1 - u) + y * u; h = g + d * Math.min(1, t * 1.3); } } // round the corner
      out.set([e, n, y, h, x.k, x.jump ? 1 : 0], x.id * 6); x.jump = false;
    } return out;
  }
}
