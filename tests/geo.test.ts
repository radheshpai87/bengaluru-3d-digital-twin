import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { area, Frame, inset, rectangle, type P, type Ring } from "../src/lib/geo/geometry";
import { at, blocks, density, roofs, shade, skyView, slope, sunlight, surface, walk, type Input, type Sun } from "../src/lib/geo/analysis";
import { ANALYSES, ANALYSIS, columns, GROUPS, PLATES } from "../src/lib/three/layers";
import { placeGroup } from "../src/lib/geo/places";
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
    assert.ok(r && checkPlot(r, s).allowed); assert.equal(findPlot(site({ open: [] }), 12, 18), null);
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
  it("measures floor area against ground", () => { const { m, far } = density(surface(flat({ buildings: [{ rings: [box(0, 0, 50, 50)], h: 9.6 }] })), [9.6]), k = Math.floor(m / 4) * m + Math.floor(m / 2); assert.ok(Math.abs(far[k] - 3) < 0.1, String(far[k])); });
  const road = (line: P[]) => ({ line, w: 6, walk: true, drive: true });
  it("finds the block inside a ring of streets", () => { const b = blocks({ radius: R, roads: [road([[-40, -40], [40, -40], [40, 40], [-40, 40], [-40, -40]])] }).list.filter((x) => x.whole); assert.equal(b.length, 1); assert.ok(Math.abs(b[0].area - 74 * 74) < 150, String(b[0].area)); });
  it("walks along streets, not through blocks", () => { const w = walk({ radius: R, roads: [road([[0, 0], [60, 0], [60, 50], [0, 50]]), road([[-80, -30], [-80, 30]])] }), end = w.find((p) => p.b[0] === 0 && p.b[1] === 50)!; assert.ok(end.d > 145 && end.d < 175, String(end.d)); assert.equal(w.find((p) => p.a[0] === -80)!.d, Infinity); });
  it("reads a one in ten slope as 10%", () => { const z = new Float32Array(N * N).map((_, i) => at(N, R, Math.floor(i / N), i % N)[0] * 0.1), s = slope(z, N, 1); assert.ok(Math.abs(s[cell(10, 10)] - 10) < 0.01 && Math.abs(s[0] - 10) < 0.01); });
  it("groups places", () => assert.deepEqual(["dental_clinic", "specialty_school", "food_and_beverage_store", "electronics_store", "bank_or_credit_union", "lake", "bus_stop"].map((c) => placeGroup(c)?.id), ["health", "education", "food", "shop", "office", undefined, "transport"]));
});

describe("exploded view", () => {
  it("keeps a short stack whole and spreads a long one to fit the screen", () => { const t = 0.56; assert.equal(columns(7, 1000, 700, 1.6, t), 1); const wide = columns(27, 1000, 700, 1.6, t), tall = columns(27, 360, 700, 1.6, t); assert.ok(wide >= 4 && wide <= 6, String(wide)); assert.ok(tall >= 2 && tall < wide, String(tall)); });
  it("has 27 plates, each in a known group with its source", () => { assert.equal(PLATES.length, 27); for (const k of ANALYSES) { assert.ok((GROUPS as readonly string[]).includes(ANALYSIS[k].group)); assert.ok(ANALYSIS[k].from.length > 20); } });
});
