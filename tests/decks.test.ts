import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cutSpan, Decks, joinDecks, placePosts, roadOnDeck } from "../src/lib/geo/decks";
import { pointSeg, type P } from "../src/lib/geo/geometry";
import type { Deck } from "../src/lib/geo/site";
import { flyover } from "../src/lib/three/flyover";
import { curve } from "../src/lib/three/geometry";

const deck = (line: P[], z: number | number[], w = 8, k: Deck["k"] = "road"): Deck => ({ k, name: "", color: "#888", w, building: false, line, z: Array.isArray(z) ? z : line.map(() => z) });
const run = (x0: number, x1: number, y = 0): P[] => Array.from({ length: Math.round(Math.abs(x1 - x0) / 12) + 1 }, (_, i) => [x0 + Math.sign(x1 - x0) * i * 12, y]);

describe("flyovers", () => {
  it("become one deck from many pieces, whichever way each was drawn", () => { const s = joinDecks([deck(run(0, 120), 7), deck(run(240, 120), 7, 12), deck(run(240, 360), 7)]); assert.equal(s.length, 1); const x = s[0].line.map((p) => p[0]); assert.equal(Math.min(...x), 0); assert.equal(Math.max(...x), 360); assert.ok(Math.max(...s[0].w) > 11); });
  it("keep a joining ramp apart from the road that runs on, and decks at other heights too", () => { const s = joinDecks([deck(run(0, 120), 7), deck(run(120, 240), 7), deck([[120, 0], [130, 7], [140, 14], [150, 21]], 7, 5), deck([[240, 0], [252, 0], [264, 0]], 13)]); assert.equal(s.length, 3); });
  it("meet the street at the foot of a ramp, and stay within a metre of the mapped line", () => { const l = Array.from({ length: 12 }, (_, i): P => [60 * Math.sin(i / 5), 60 - 60 * Math.cos(i / 5)]), s = joinDecks([deck(l, l.map((_, i) => Math.min(6.8, 0.4 + i * 0.66)))])[0]; assert.ok(s.z[0] < 0.3); for (const p of s.line) assert.ok(Math.abs(Math.hypot(p[0], p[1] - 60) - 60) < 1); });
  it("end exactly at the edge of the circle", () => { const c = cutSpan(joinDecks([deck(run(-120, 120), 7)])[0], 50); assert.equal(c.length, 1); for (const p of [c[0].line[0], c[0].line.at(-1)!]) assert.ok(Math.abs(Math.hypot(...p) - 50) < 1e-6); });
  it("stand on pillars that fit under them: one cap for two side by side, none on a road below", () => {
    const D = new Decks(joinDecks([deck(run(0, 240), 7), deck(run(240, 0, 8.5), 7)])), p = placePosts([{ at: [60, 0], h: 5.4, generated: true, metro: false }, { at: [60, 8.5], h: 5.4, generated: true, metro: false }], D); assert.equal(p.length, 1); assert.ok(p[0].hi - p[0].lo > 11); for (const l of [p[0].lo, p[0].hi]) { const q: P = [p[0].at[0] - p[0].dir[1] * l, p[0].at[1] + p[0].dir[0] * l]; assert.ok(D.near(q, 12).some((h) => h.d < h.w / 2)); }
    const X = new Decks(joinDecks([deck(run(0, 240), 13.6), deck([[60, -60], [60, -30], [60, 0], [60, 30], [60, 60]], 6.8)])); assert.equal(placePosts([{ at: [60, 0], h: 12, generated: true, metro: false }], X).length, 0);
  });
  it("have a wall on the outside and none between roads that join", () => { const tops = (d: Deck[]) => { const m = flyover(new Decks(joinDecks(d)), [], () => 0).concrete; let n = 0; for (let i = 0; i < m.count; i++) { const y = m.pos[i * 3 + 1], z = -m.pos[i * 3 + 2]; if (y > 7.8 && m.pos[i * 3] > 60 && m.pos[i * 3] < 180 && z > 1 && z < 6) n++; } return n; }; assert.ok(tops([deck(run(0, 240), 7)]) > 0); assert.equal(tops([deck(run(0, 240), 7), deck(run(0, 240, 6), 7)]), 0); });
  it("have faces that all look outwards", () => { const o = flyover(new Decks(joinDecks([deck(run(0, 120), 7)])), placePosts([{ at: [60, 0], h: 5.4, generated: true, metro: false }], new Decks(joinDecks([deck(run(0, 120), 7)]))), () => 0); for (const m of [o.concrete, o.tar, o.marks]) for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => m.pos.slice(m.idx[t + k] * 3, m.idx[t + k] * 3 + 3)), u = b.map((v, i) => v - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], d = n.reduce((s, x, i) => s + x * m.nor[m.idx[t] * 3 + i], 0); assert.ok(d > -1e-6, `triangle ${t / 3}`); } });
});
describe("roads that climb to a bridge", () => {
  const bank = { ...deck(run(0, 60), [0.4, 1.6, 2.8, 4, 5.2, 6.3]), fill: true }, span = deck(run(60, 180), 6.3);
  it("are solid up to the bridge, and the bridge is not", () => { const s = joinDecks([span, bank]); assert.equal(s.length, 1); s[0].line.forEach((p, i) => assert.equal(s[0].fill[i], p[0] <= 60.01 ? 1 : 0, `at ${p[0]}`)); const m = flyover(new Decks(s), [], () => 0).concrete, under = (x0: number, x1: number) => { for (let i = 0; i < m.count; i++) if (m.pos[i * 3] > x0 && m.pos[i * 3] < x1 && m.pos[i * 3 + 1] < 0.1) return true; return false; }; assert.ok(under(40, 59)); assert.ok(!under(70, 170)); });
  it("are told apart from a street that only runs below", () => { const on = roadOnDeck([bank, span]); assert.ok(on([30, 0.3], [1, 0])); assert.ok(on([100, 0], [-1, 0])); assert.ok(!on([100, 4], [1, 0])); assert.ok(!on([100, 0], [0, 1])); });
});
describe("other bridges", () => {
  const outward = (m: { count: number; pos: number[]; nor: number[]; idx: number[] }, name: string) => { let bad = 0; for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => m.pos.slice(m.idx[t + k] * 3, m.idx[t + k] * 3 + 3)), u = b.map((v, i) => v - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n.reduce((s, x, i) => s + x * m.nor[m.idx[t] * 3 + i], 0) < -1e-6) bad++; } assert.equal(bad, 0, `${name}: ${bad} of ${m.idx.length / 3}`); };
  it("a skywalk has steps, a roof and columns, all facing out", () => { const f = flyover(new Decks(joinDecks([deck([[0, 0], [12, 0], [24, 0], [36, 0], [48, 0]], [0.4, 6.6, 6.8, 6.6, 0.4], 3, "foot")])), [], () => 0); const roof = [...f.stripes.values()][0]; assert.ok(Math.max(...roof.pos.filter((_, i) => i % 3 === 1)) > 9); assert.ok(Math.min(...f.concrete.pos.filter((_, i) => i % 3 === 1)) < 0); for (const [n, m] of [["concrete", f.concrete], ["steel", f.rails], ["roof", roof]] as const) outward(m, n); });
  it("a railway bridge has steel on both sides, and a small road bridge has parapets", () => { const r = flyover(new Decks(joinDecks([deck(run(0, 36), 0.3, 4.4, "rail")])), [], () => 0); assert.ok(r.rails.count > 0); assert.equal(r.tar.count, 0); outward(r.rails, "girders"); const c = flyover(new Decks(joinDecks([deck([[0, 0], [4, 0], [8, 0], [12, 0], [16, 0]], [0.4, 0.8, 0.8, 0.8, 0.4], 8)])), [], () => 0); assert.ok(Math.max(...c.concrete.pos.filter((_, i) => i % 3 === 1)) > 1.2); assert.ok(c.tar.count > 0); });
});
describe("streets", () => {
  it("bend through every mapped point, and keep a real corner sharp", () => { const l: P[] = [[0, 0], [40, 0], [78, 12], [110, 36], [110, 90]], c = curve(l); for (const p of l) assert.ok(c.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9)); assert.ok(c.length > l.length); for (const q of c) assert.ok(l.slice(1).some((b, i) => pointSeg(q, l[i], b) < 2.5)); const t = curve([[0, 0], [50, 0], [50, 50]]); assert.equal(t.length, 3); });
});
