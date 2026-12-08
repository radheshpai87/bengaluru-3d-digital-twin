import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cutToCircle, reaches } from "../src/lib/geo/circle";
import { area, bbox, Frame, inset, inside, insidePoly, rectangle, type P, type Ring } from "../src/lib/geo/geometry";
import { buildParts, SHAPES, type Form, type Part, type Shape } from "../src/lib/geo/shapes";
import { onRing, sitePlan, type Boundary } from "../src/lib/geo/siteplan";
import { at, blocks, density, roofs, shade, skyView, slope, sunlight, surface, walk, type Input, type Sun } from "../src/lib/geo/analysis";
import { ANALYSES, ANALYSIS, columns, GROUPS, PLATES } from "../src/lib/three/layers";
import { placeGroup } from "../src/lib/geo/places";
import { basement, LEVEL, SLOPE } from "../src/lib/geo/basement";
import { KINDS, needs, type KindId } from "../src/lib/geo/kinds";
import { checkPlot, findPlot, massing } from "../src/lib/geo/placement";
import { lakeBuffer2025, setbacks } from "../src/lib/geo/rules";
import type { SiteModel } from "../src/lib/geo/site";
import { daylight, istInstant, sunPosition } from "../src/lib/geo/sun";

const deg = 180 / Math.PI;
const site = (o: Partial<SiteModel> = {}): SiteModel => ({
  frame: new Frame(77.5946, 12.9716), radius: 300, name: "t", buildings: [], roads: [{ c: "residential", w: 6, bridge: false, tunnel: false, line: [[-300, -20], [300, -20]] }], ground: [], drains: [], lostLakes: [],
  decks: [], piers: [], trees: [], places: [], bus: [], stations: [], metro: [], contours: [], open: [], ward: null, elevation: () => 900, ...o });
const box = (x: number, y: number, w: number, h: number): Ring => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const building = (r: Ring) => ({ id: 1, h: 6, hs: 2 as const, e: 0, use: "unknown", useMapped: false, rings: [r], at: r[0] });
const plot = rectangle([0, 0], 12, 18, 0);
const titles = (s: SiteModel, r = plot) => checkPlot(r, s).findings.filter((f) => f.level === "block").map((f) => f.title);

describe("geometry", () => {
  it("round-trips longitude and latitude", () => { const f = new Frame(77.6, 12.97), q = f.to(f.from(77.605, 12.975)); assert.ok(Math.abs(q[0] - 77.605) < 1e-9 && Math.abs(q[1] - 12.975) < 1e-9); });
  it("measures true metres", () => { const f = new Frame(77.6, 12.97), p = f.from(77.6, 12.971); assert.ok(Math.abs(p[1] - 110.65) < 0.8, String(p[1])); });
  it("insets each edge by its own distance, for either winding", () => {
    assert.equal(Math.round(area(inset(box(0, 0, 10, 20), [1, 2, 3, 4]))), 4 * 16);
    assert.equal(Math.round(area(inset([...box(0, 0, 10, 20)].reverse(), [3, 2, 1, 4]))), 4 * 16);
    assert.deepEqual(inset(box(0, 0, 4, 4), [3, 3, 3, 3]), []);
  });
});

describe("sun", () => {
  it("stands almost overhead at local noon in late April", () => assert.ok(sunPosition(istInstant("2026-04-24", 738), 12.97, 77.59).altitude * deg > 89));
  it("is due south and about 53.6 degrees high at the December solstice noon", () => { const s = sunPosition(istInstant("2026-12-21", 738), 12.97, 77.59); assert.ok(Math.abs(s.altitude * deg - 53.6) < 0.3); assert.ok(Math.abs(s.azimuth * deg - 180) < 2); });
  it("gives Bengaluru's published sunrise and sunset to a few minutes", () => { const d = daylight("2026-12-21", 12.97, 77.59); assert.ok(Math.abs(d.rise - (6 * 60 + 36)) < 5, String(d.rise)); assert.ok(Math.abs(d.set - (17 * 60 + 58)) < 5, String(d.set)); });
});

describe("rules", () => {
  it("follows the 2025 lake table", () => assert.deepEqual([0.04, 0.5, 5, 20, 60, 150].map((a) => lakeBuffer2025(a * 4046.86)), [0, 3, 6, 12, 24, 30]));
  it("follows Table 8 of January 2026", () => { assert.equal(setbacks(111, 9, 12).front, 0.9); assert.equal(setbacks(223, 12, 18).left, 0.8); assert.ok(Math.abs(setbacks(400, 20, 20).front - 2.4) < 1e-9); assert.equal(setbacks(5000, 50, 100).rear, 5); });
});

describe("placement never allows building over something", () => {
  it("allows clear ground by a road", () => assert.equal(checkPlot(plot, site()).allowed, true));
  it("blocks a footprint that overlaps a corner", () => assert.deepEqual(titles(site({ buildings: [building(box(5, 8, 10, 10))] })), ["A building is already here"]));
  it("blocks a building wholly inside the plot", () => assert.deepEqual(titles(site({ buildings: [building(box(-2, -2, 4, 4))] })), ["A building is already here"]));
  it("blocks a plot wholly inside a building", () => assert.deepEqual(titles(site({ buildings: [building(box(-50, -15, 100, 100))] })), ["A building is already here"]));
  it("blocks a long building crossing the plot with no corner inside", () => assert.deepEqual(titles(site({ buildings: [building(box(-40, -2, 80, 4))] })), ["A building is already here"]));
  it("allows a neighbour that only shares the boundary", () => assert.equal(checkPlot(plot, site({ buildings: [building(box(6, -9, 10, 18))] })).allowed, true));
  it("allows a plot in a building's courtyard", () => { const b = building(box(-60, -15, 120, 100)); b.rings.push(box(-30, -12, 60, 60)); assert.equal(checkPlot(plot, site({ buildings: [b] })).allowed, true); });
  it("blocks roads, water, parks and flyovers", () => {
    assert.deepEqual(titles(site({ roads: [{ c: "primary", w: 12, bridge: false, tunnel: false, line: [[-99, 0], [99, 0]] }] })), ["On a road"]);
    assert.deepEqual(titles(site({ ground: [{ k: "water", rings: [box(0, 0, 60, 60)] }] })), ["On water"]);
    assert.deepEqual(titles(site({ ground: [{ k: "park", rings: [box(0, 0, 60, 60)] }] })), ["Reserved land"]);
    assert.deepEqual(titles(site({ decks: [{ k: "road", name: "", color: "", w: 10, building: false, line: [[-99, 3], [99, 3]], z: [6, 6] }] })), ["Under a flyover"]);
  });
  it("separates the agreed lake buffer from the disputed one", () => {
    const lake = (x: number) => site({ ground: [{ k: "water", rings: [box(x, -100, 200, 200)] }] }); // 9.9 acres: 6 m or 30 m
    assert.deepEqual(titles(lake(10)), ["Inside the lake buffer"]);
    const r = checkPlot(plot, lake(20)); assert.equal(r.allowed, true); assert.ok(r.findings.some((f) => f.level === "check" && f.title === "Inside the 30 m lake line"));
  });
  it("blocks the drain buffer", () => assert.deepEqual(titles(site({ drains: [{ k: "primary", line: [[15, -99], [15, 99]] }] })), ["Inside the drain buffer"]));
  it("only suggests spots that pass the check", () => {
    const s = site({ open: [{ area: 3600, rings: [box(-30, -14, 60, 60)] }], buildings: [building(box(-30, -14, 30, 60))] }), r = findPlot(s, 12, 18)!;
    assert.ok(r && checkPlot(r, s).allowed); const bare = site({ open: [] }), q = findPlot(bare, 12, 18); assert.ok(q && checkPlot(q, bare).allowed, "looks along the street when no open ground is mapped"); assert.equal(findPlot(site({ open: [], buildings: [building(box(-400, -400, 800, 800))] }), 12, 18), null);
  });
});

describe("massing", () => {
  const road = site().roads[0];
  it("puts the front setback on the road side", () => { const m = massing(box(0, 0, 12, 18), road, { floors: 2, floorHeight: 3.2, roadWidth: 9, far: 1.75 }); assert.equal(m.frontEdge, 0); assert.ok(Math.min(...m.envelope.map((p: P) => p[1])) > 0.99); });
  it("reports a floor area ratio over the limit instead of calling it compliant", () => { const m = massing(box(0, 0, 12, 18), road, { floors: 4, floorHeight: 3.2, roadWidth: 9, far: 1.75 }); assert.ok(m.far > 1.75 && m.problems.some((p) => p.includes("Floor area ratio"))); assert.ok(m.problems.some((p) => p.includes("12 m"))); });
});

describe("site analyses", () => {
  const N = 200, R = 100, flat = (o: Partial<Input> = {}): Input => ({ radius: R, n: N, ground: new Float32Array(N * N), buildings: [], trees: [], roads: [], ...o });
  const cell = (x: number, y: number) => Math.floor(((R - y) / (2 * R)) * N) * N + Math.floor(((x + R) / (2 * R)) * N);
  const tower = { rings: [box(-5, -5, 10, 10)], h: 20 }, sun = (azDeg: number, altDeg: number): Sun => ({ az: azDeg / deg, alt: altDeg / deg, weight: 1 });
  it("throws a shadow away from the sun, as long as the height says", () => {
    const s = surface(flat({ buildings: [tower] }));
    for (const [az, dx, dy] of [[0, 0, -1], [90, -1, 0], [180, 0, 1], [270, 1, 0], [135, -0.7071, 0.7071], [200, 0.342, 0.9397]] as const) {
      const S = shade(s, sun(az, 45)), dark = (d: number) => S[cell(dx * d, dy * d)] > 0.5;
      assert.ok(dark(15), `azimuth ${az}: shaded 15 m out`); assert.ok(!dark(34), `azimuth ${az}: clear 34 m out`); assert.ok(!dark(-12), `azimuth ${az}: clear on the sunny side`);
    }
  });
  it("counts sun only where it lands", () => { const t = sunlight(surface(flat({ buildings: [tower] })), [sun(90, 45), sun(270, 45)]); assert.equal(t[cell(-15, 0)], 1); assert.equal(t[cell(0, 60)], 2); assert.ok(Number.isNaN(t[cell(0, 0)])); });
  it("shades a low roof behind a tower and not the tower", () => { const low = { rings: [box(-17, -4, 8, 8)], h: 4 }, r = roofs(surface(flat({ buildings: [tower, low] })), [sun(90, 35), sun(270, 35)], 2); assert.equal(r[0], 1); assert.ok(Math.abs(r[1] - 0.5) < 0.05, String(r[1])); });
  it("sees the whole sky in a field and less beside a wall", () => { const v = skyView(surface(flat({ buildings: [{ rings: [box(0, -90, 20, 180)], h: 30 }] }))); assert.ok(v[cell(-80, 0)] > 0.9); assert.ok(v[cell(-3, 0)] > 0.45 && v[cell(-3, 0)] < 0.62, String(v[cell(-3, 0)])); });
  it("measures floor area against ground", () => { const { m, far } = density(surface(flat({ buildings: [{ rings: [box(0, 0, 50, 50)], h: 9.6 }] })), [3]), k = Math.floor(m / 4) * m + Math.floor(m / 2); assert.ok(Math.abs(far[k] - 3) < 0.1, String(far[k])); });
  const road = (line: P[]) => ({ line, w: 6, walk: true, drive: true });
  it("finds the block inside a ring of streets", () => { const b = blocks({ radius: R, roads: [road([[-40, -40], [40, -40], [40, 40], [-40, 40], [-40, -40]])] }).list.filter((x) => x.whole); assert.equal(b.length, 1); assert.ok(Math.abs(b[0].area - 74 * 74) < 150, String(b[0].area)); });
  it("walks along streets, not through blocks", () => { const w = walk({ radius: R, roads: [road([[0, 0], [60, 0], [60, 50], [0, 50]]), road([[-80, -30], [-80, 30]])] }), end = w.find((p) => p.b[0] === 0 && p.b[1] === 50)!; assert.ok(end.d > 145 && end.d < 175, String(end.d)); assert.equal(w.find((p) => p.a[0] === -80)!.d, Infinity); });
  it("reads a one in ten slope as 10%", () => { const z = new Float32Array(N * N).map((_, i) => at(N, R, Math.floor(i / N), i % N)[0] * 0.1), s = slope(z, N, 1); assert.ok(Math.abs(s[cell(10, 10)] - 10) < 0.01 && Math.abs(s[0] - 10) < 0.01); });
  it("groups places", () => assert.deepEqual(["dental_clinic", "specialty_school", "food_and_beverage_store", "electronics_store", "bank_or_credit_union", "lake", "bus_stop"].map((c) => placeGroup(c)?.id), ["health", "education", "food", "shop", "office", undefined, "transport"]));
});

describe("exploded view", () => {
  it("spreads plates to fit the screen", () => { const t = 0.56; assert.equal(columns(1, 1000, 700, 1.6, t), 1); const wide = columns(28, 1000, 700, 1.6, t), tall = columns(28, 360, 700, 1.6, t); assert.ok(wide >= 4 && wide <= 6, String(wide)); assert.ok(tall >= 2 && tall < wide, String(tall)); });
  it("has 29 plates with what is underground at the bottom, each with its source", () => { assert.equal(PLATES.length, 29); assert.equal(PLATES[0], "under"); assert.equal(PLATES[1], "land"); assert.equal(new Set(PLATES).size, 29); for (const k of ANALYSES) { assert.ok((GROUPS as readonly string[]).includes(ANALYSIS[k].group)); assert.ok(ANALYSIS[k].from.length > 20); } });
});

describe("building shapes", () => {
  const env: Ring = box(0, 0, 30, 20), make = (shape: Shape, o: Partial<Form> = {}) => buildParts(env, [0, 0], [30, 0], { shape, size: 1, wing: 0.3, turn: 0, floors: 8, ...o }), A = (p: ReturnType<typeof make>, f = 0) => p.filter((q) => q.from <= f && q.to > f).reduce((a, q) => a + area(q.ring), 0);
  it("stays inside the buildable outline, with no overlap, for every shape, turn and an odd outline", () => {
    const odd: Ring = [[0, 0], [30, 3], [26, 24], [4, 18]];
    for (const e of [env, odd]) for (const shape of Object.keys(SHAPES) as Shape[]) for (const turn of [0, 1, 2, 3]) {
      const ps = buildParts(e, e[0], e[1], { shape, size: 0.9, wing: 0.3, turn, floors: 8 }); assert.ok(ps.length, shape);
      for (const p of ps) for (const q of p.ring) assert.ok(inside(q, e) || onRing(q, e) < 0.02, `${shape} ${turn}`);
      for (let x = 0.5; x < 30; x += 1.3) for (let y = 0.5; y < 24; y += 1.3) for (const f of [0, 7]) assert.ok(ps.filter((p) => p.from <= f && p.to > f && inside([x, y], p.ring)).length <= 1, `${shape} overlaps`);
    }
  });
  it("has the areas you would work out by hand", () => { assert.ok(Math.abs(A(make("block")) - 600) < 0.1); assert.ok(Math.abs(A(make("l")) - (30 * 6 + 14 * 6)) < 0.1); assert.ok(Math.abs(A(make("court")) - (600 - 18 * 8)) < 0.1); assert.ok(Math.abs(A(make("round")) - (Math.PI * 150)) < 4); assert.ok(Math.abs(A(make("podium"), 7) - 600 * 0.36) < 0.1); });
  it("opens the U towards the road and turns it away after two quarter turns", () => { const open = (t: number) => !make("u", { turn: t }).some((p) => inside([15, 2], p.ring)); assert.ok(open(0)); assert.ok(!open(2)); });
  it("counts every floor of a stepped building once", () => { const p = make("steps", { floors: 7 }), n = Math.max(...p.map((q) => q.to)); assert.equal(n, 7); for (let f = 0; f < 7; f++) assert.equal(p.filter((q) => q.from <= f && q.to > f).length, 1); assert.ok(A(p, 6) < A(p, 0)); });
  it("does not count a stilt floor in the 12 m limit, and does in the 15 m one", () => { const r = box(0, 0, 12, 18), o = { floors: 4, floorHeight: 3, far: 9, stilt: true }; assert.ok(!massing(r, null, { ...o, roadWidth: 12 }).problems.some((p) => p.startsWith("Height"))); const big = box(0, 0, 30, 40); assert.ok(massing(big, null, { ...o, floors: 5, roadWidth: 6 }).problems.some((p) => p.startsWith("Height is 18.0"))); });
});
describe("site plan", () => {
  const ring = box(-10, 0, 20, 25), opt: Boundary = { wallHeight: 1.5, gateEdge: -1, gateAt: -1, gateWidth: 3.5, stilt: false }, parts = (r = ring): Part[] => [{ ring: box(r[0][0] + 3, r[0][1] + 9, 14, 13), from: 0, to: 3, block: 0 }];
  const street = (y: number, c = "residential", name?: string) => ({ c, w: 6, bridge: false, tunnel: false, name, line: [[-250, y], [250, y]] as P[] }), go = (s: SiteModel, o: Partial<Boundary> = {}, r = ring) => sitePlan(r, parts(r), 0, s, { ...opt, ...o });
  it("puts the gate on the road side and leaves a gap of that size in the wall", () => { const p = go(site({ roads: [street(-4)] })), L = p.wall.reduce((a, [x, y]) => a + Math.hypot(x[0] - y[0], x[1] - y[1]), 0); assert.equal(p.gate!.edge, 0); assert.ok(Math.abs(L - (90 - 3.5 - 1.1)) < 0.01, String(L)); assert.ok(p.access!.length < 1.5); assert.ok(p.drive); assert.ok(p.drive!.every((q) => !inside(q, parts()[0].ring))); });
  it("moves the gate away from a tree", () => { const s = site({ roads: [street(-4)], trees: [{ at: [0, -2], h: 8, r: 0.5 }] }), p = go(s); assert.ok(Math.abs(p.gate!.at[0]) > 3); assert.ok(!p.notes.some((n) => n.title.includes("tree"))); assert.ok(go(s, { gateAt: 0.5 }).notes.some((n) => n.title.includes("tree"))); });
  it("goes round a building that blocks the way, and says when there is no way", () => {
    const wall = building(box(-14, -14, 28, 4)), p = go(site({ roads: [street(-30)], buildings: [wall] })); assert.ok(p.access!.length > 30, String(p.access!.length)); assert.ok(p.access!.line.length > 2);
    for (let i = 0; i + 1 < p.access!.line.length; i++) for (let t = 0; t <= 1; t += 0.05) { const a = p.access!.line[i], b = p.access!.line[i + 1]; assert.ok(!inside([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], wall.rings[0])); }
    assert.ok(p.notes.some((n) => n.title.includes("access road"))); const shut = go(site({ roads: [street(-30)], buildings: [building(box(-200, -14, 400, 4))] })); assert.equal(shut.access, null); assert.ok(shut.notes.some((n) => n.title.startsWith("No clear way")));
  });
  it("follows streets to the nearest main road", () => { const s = site({ roads: [street(-4), { ...street(0), line: [[100, -4], [100, 120]] }, street(120, "secondary", "Big Road")] }), r = go(s).route!; assert.equal(r.road, "Big Road"); assert.ok(Math.abs(r.length - 224) < 18, String(r.length)); });
  it("keeps bays and trees inside the plot and off the building", () => { const big = box(-25, 0, 50, 60), q: Part[] = [{ ring: box(-10, 25, 20, 20), from: 0, to: 4, block: 0 }], p = sitePlan(big, q, 0, site({ roads: [street(-4)] }), opt); assert.ok(p.bays.length > 3 && p.trees.length > 5); for (const t of [...p.trees, ...p.bays.map((b) => b.at)]) assert.ok(inside(t, big) && !inside(t, q[0].ring)); const under = sitePlan(big, q, 0, site({ roads: [street(-4)] }), { ...opt, stilt: true }); assert.ok(under.bays.every((b) => b.under && inside(b.at, q[0].ring))); });
});
describe("cutting a building where the circle ends", () => {
  const sum = (parts: Ring[][]) => parts.reduce((a, p) => a + area(p[0]) - p.slice(1).reduce((x, h) => x + area(h), 0), 0), all = (parts: Ring[][], R: number) => parts.flat(2).every((p) => Math.hypot(p[0], p[1]) <= R + 1e-6);
  /** Count small squares that are inside both, as a check that shares no code with the cut. */
  const raster = (rings: Ring[], R: number, s = 0.25) => { const [a, b, c, d] = bbox(rings[0]); let n = 0; for (let x = a + s / 2; x < c; x += s) for (let y = b + s / 2; y < d; y += s) if (Math.hypot(x, y) < R && insidePoly([x, y], rings)) n++; return n * s * s; };
  const box = (x0: number, y0: number, x1: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  it("leaves a building alone when it is inside", () => { const r = [box(0, 0, 20, 20)]; assert.equal(cutToCircle(r, 100)[0], r); });
  it("drops one that is outside, and knows which ones reach in", () => { assert.equal(cutToCircle([box(120, 0, 140, 20)], 100).length, 0); assert.ok(!reaches([box(120, 0, 140, 20)], 100)); assert.ok(reaches([box(95, -5, 160, 5)], 100) && reaches([box(80, -300, 90, 300)], 100) && reaches([box(-400, -400, 400, 400)], 100)); });
  for (const [name, rings, pieces] of [["a block", [box(80, -10, 130, 10)], 1], ["a bar right across", [box(-150, -10, 150, 10)], 1], ["a comb with three teeth inside", [[[130, -40], [130, 40], [80, 40], [80, 30], [120, 30], [120, 5], [80, 5], [80, -5], [120, -5], [120, -30], [80, -30], [80, -40]] as Ring], 3], ["a courtyard that is cut too", [box(60, -30, 130, 30), box(80, -15, 115, 15)], 1], ["a courtyard well inside", [box(40, -30, 130, 30), box(50, -10, 70, 10)], 1], ["clockwise footprint", [[...box(80, -10, 130, 10)].reverse()], 1]] as [string, Ring[], number][])
    it(`keeps exactly the inside of ${name}`, () => { const c = cutToCircle(rings, 100); assert.equal(c.length, pieces); assert.ok(all(c, 100)); assert.ok(Math.abs(sum(c) - raster(rings, 100)) < raster(rings, 100) * 0.015 + 1, `${sum(c)} against ${raster(rings, 100)}`); });
  it("holds for hundreds of random shapes", () => { let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 300; k++) { const a0 = rnd() * 6.28, cx = Math.cos(a0) * 95, cy = Math.sin(a0) * 95, n = 4 + Math.floor(rnd() * 9), r: Ring = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, d = 8 + rnd() * 30; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d] as P; }), c = cutToCircle([r], 100), want = raster([r], 100, 0.5); assert.ok(all(c, 100)); assert.ok(Math.abs(sum(c) - want) < want * 0.04 + 6, `shape ${k}: ${sum(c).toFixed(1)} against ${want}`); } });
});
describe("kinds of building", () => {
  const FT = 0.3048, plot = (w: number, d: number): Ring => [[0, 0], [w * FT, 0], [w * FT, d * FT], [0, d * FT]];
  for (const k of Object.keys(KINDS) as KindId[]) it(`${KINDS[k].label} stands on the plot suggested for it`, () => { const [a, b] = KINDS[k].plot, r = plot(a, b), p = KINDS[k].set, m = massing(r, null, { ...p, roadWidth: 12 }); assert.ok(m.parts.length >= p.across * p.deep, `${m.parts.length} pieces`); assert.equal(new Set(m.parts.map((x) => x.block)).size, p.across * p.deep); assert.deepEqual(m.problems, []); for (const x of m.parts) for (const q of x.ring) assert.ok(inside(q, r) || onRing(q, r) < 0.01); });
  it("keeps the blocks of a colony apart", () => { const { set: p, plot: [w, d] } = KINDS.villas, m = massing(plot(w, d), null, { ...p, roadWidth: 12 }); assert.equal(needs("villas", m.builtUp, m.footprint, 100, 30).units, 30); m.parts.forEach((a, i) => m.parts.slice(i + 1).forEach((b) => { if (a.block !== b.block) assert.ok(Math.min(...a.ring.map((q) => onRing(q, b.ring))) > p.gap - 0.01); })); });
  it("follows the parking table", () => { assert.equal(needs("flats", 1000, 250, 50).cars, Math.ceil(16 * 0.5 * 1.1)); assert.equal(needs("flats", 1000, 250, 100).cars, Math.ceil(8 * 1.1)); assert.equal(needs("flats", 5000, 900, 240).cars, Math.ceil(17 * 2 * 1.1)); assert.equal(needs("office", 1000, 250, 100).cars, 22); assert.equal(needs("mall", 1000, 250, 100).cars, 20); assert.equal(needs("school", 2000, 900, 100).cars, 11); assert.deepEqual([needs("warehouse", 1200, 1200, 100).cars, needs("warehouse", 1200, 1200, 100).lorries], [8, 3]); assert.equal(needs("house", 200, 100, 100).cars, null); });
  it("draws a basement that cars can use", () => { const r: Ring = [[0, 0], [50, 0], [50, 45], [0, 45]], b = basement(r, [1, 0], [0, -1], 2)!; assert.ok(b.ramp && Math.abs(Math.hypot(b.ramp.to[0] - b.ramp.from[0], b.ramp.to[1] - b.ramp.from[1]) - LEVEL * SLOPE) < 1e-6); assert.ok(b.bays.length > 30 && b.bays.length < (50 * 45) / 18, `${b.bays.length} spaces`); const box = (q: P): Ring => [[q[0] - 1.49, q[1] - 2.99], [q[0] + 1.49, q[1] - 2.99], [q[0] + 1.49, q[1] + 2.99], [q[0] - 1.49, q[1] + 2.99]]; for (const a of b.bays) { for (const q of box(a.at)) assert.ok(inside(q, r)); assert.ok(a.at[0] + 1.5 < b.ramp.from[0] - b.ramp.width / 2 + 0.01, "clear of the ramp"); assert.ok(Math.abs(a.at[0] - b.core.at[0]) > (3 + b.core.w) / 2 || Math.abs(a.at[1] - b.core.at[1]) > (6 + b.core.d) / 2, "clear of the stairs"); } b.bays.forEach((x, i) => b.bays.slice(i + 1).forEach((y) => assert.ok(Math.abs(x.at[0] - y.at[0]) > 2.99 || Math.abs(x.at[1] - y.at[1]) > 5.99, "two cars in one space"))); });
  it("says so when a ramp does not fit", () => { const b = basement([[0, 0], [12, 0], [12, 18], [0, 18]], [1, 0], [0, -1], 1)!; assert.equal(b.ramp, null); assert.equal(basement([[0, 0], [5, 0], [5, 5], [0, 5]], [1, 0], [0, -1], 1), null); });
});
