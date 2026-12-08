import * as THREE from "three";
import { at, floorsOf, slope, type Input, type Job, type Results, type Sun } from "../geo/analysis";
import { SPEED_BANDS, type Climate } from "../geo/climate";
import type { P } from "../geo/geometry";
import { loadMeasured, type Measured } from "../geo/measured";
import { loadSewers } from "../geo/pipes";
import { PLACE_GROUPS, placeGroup } from "../geo/places";
import { concern, CONCERN, loadRisk, riskAt } from "../geo/risk";
import type { Place, SiteModel } from "../geo/site";
import { daylight, istInstant, sunPosition } from "../geo/sun";
import { FLOW, flowColor, type TrafficView } from "./cars";
import { buildingsMesh, disc, Mesher, skirt, tube, type Ground } from "./geometry";
import type { AnalysisKey } from "./layers";
import { HEIGHT_RAMP, HEIGHT_STOPS, USE, type Theme } from "./palette";

/** What the interface shows beside a plate. `note` replaces the picture when there is no data here. */
export interface PlateInfo { legend: [color: string, label: string][]; fact: string; note?: string }
export interface Settings { day: string; minutes: number; rain: number; /** The server has sewer lines. */ sewers: boolean; /** The traffic plate is drawn again when this changes. */ hour: string }
/** Which settings change which plates, so moving the sun redraws three pictures and not twenty. */
export const DEPENDS: Partial<Record<AnalysisKey, (keyof Settings)[]>> = { shadow: ["day", "minutes"], sunlight: ["day"], sunpath: ["day", "minutes"], flood: ["rain"], traffic: ["hour"] };

type Bin = [from: number, color: string, label: string];
const bin = (b: Bin[], v: number) => (Number.isNaN(v) ? null : (b.findLast((x) => v >= x[0]) ?? b[0])[1]), key = (b: Bin[]) => b.map(([, c, l]) => [c, l] as [string, string]);
const N = 1024, rad = Math.PI / 180, nf = (v: number, d = 0) => v.toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d }), /** Known values of the cells inside the circle. */ within = (v: Float32Array, n: number, R: number) => { const out = new Float32Array(v.length), k = (2 * R) / n; let m = 0; for (let r = 0; r < n; r++) for (let c = 0, y = R - (r + 0.5) * k; c < n; c++) { const x = (c + 0.5) * k - R, w = v[r * n + c]; if (w === w && x * x + y * y < R * R) out[m++] = w; } return out.subarray(0, m); }, /** Typed arrays sort numbers without calling back into this code, which is many times faster on a grid. */ median = (a: ArrayLike<number>) => { const f = Float32Array.from(a).filter((v) => !Number.isNaN(v)).sort(); return f.length ? f[f.length >> 1] : NaN; };
const INK = { light: { base: "#f3f6f2", road: "#d5dcd6", solid: "#b4bfb8", text: "#16241e", line: "rgba(22,36,30,.35)" }, dark: { base: "#1b2823", road: "#32433c", solid: "#50635b", text: "#dfe9e2", line: "rgba(223,233,226,.35)" } };

const HEAT: Bin[] = [[-99, "#3f7fb0", "Below 34 °C"], [34, "#86b7cb", "34 to 36 °C"], [36, "#cfe0d2", "36 to 38 °C"], [38, "#f5e3a8", "38 to 40 °C"], [40, "#f2b667", "40 to 42 °C"], [42, "#e07a42", "42 to 44 °C"], [44, "#a82a3a", "44 °C and above"]];
const GREENNESS: Bin[] = [[-9, "#cfc6b4", "Built or bare, below 0.15"], [0.15, "#dde0a8", "Sparse, 0.15 to 0.25"], [0.25, "#aecb7d", "Some, 0.25 to 0.4"], [0.4, "#68a455", "Green, 0.4 to 0.55"], [0.55, "#23723a", "Dense, above 0.55"]];
const PEOPLE: Bin[] = [[0, "#ece4f2", "Under 50 a hectare"], [50, "#cdb8e0", "50 to 150"], [150, "#a583c8", "150 to 250"], [250, "#7b4ba8", "250 to 400"], [400, "#4b1d78", "400 and above"]];
const SLOPE: Bin[] = [[0, "#e6ecd9", "Nearly flat, under 2%"], [2, "#e8d7a0", "2 to 5%"], [5, "#dca65c", "5 to 8%"], [8, "#b96a35", "8 to 12%"], [12, "#7c3418", "Steep, over 12%"]];
const SKY: Bin[] = [[0, "#2c3e63", "Under 30% of the sky"], [0.3, "#4b73a0", "30 to 50%"], [0.5, "#7fabc9", "50 to 70%"], [0.7, "#b7d5e1", "70 to 85%"], [0.85, "#e9f3f2", "Over 85%"]];
const HOURS: Bin[] = [[0, "#3b4a68", "Under 2 hours"], [2, "#7a6f86", "2 to 4"], [4, "#c48a62", "4 to 6"], [6, "#eeb44e", "6 to 8"], [8, "#fbe08a", "8 and more"]];
const ROOF: Bin[] = [[0, "#4d4a6b", "Loses over 30% to shade"], [0.7, "#92607a", "Loses 15 to 30%"], [0.85, "#d97f5b", "Loses 7 to 15%"], [0.93, "#f2b04c", "Loses 2 to 7%"], [0.98, "#fbe27f", "In full sun"]];
const FLOORS: Bin[] = [[1, "#d9e7ea", "1"], [2, "#a9cdd6", "2"], [3, "#6fabbd", "3"], [4, "#3c819c", "4 to 5"], [6, "#2c6696", "6 to 10"], [11, "#3d4f9f", "11 and more"]];
const FAR: Bin[] = [[0, "#f3e2d2", "Under 0.5"], [0.5, "#efbf95", "0.5 to 1"], [1, "#e4905f", "1 to 1.5"], [1.5, "#c65a3e", "1.5 to 2.5"], [2.5, "#85252f", "2.5 and more"]];
const MINUTES: Bin[] = [[0, "#0f5d4e", "Under 2 minutes"], [2, "#2e9a72", "2 to 4"], [4, "#93c45c", "4 to 6"], [6, "#efb73e", "6 to 8"], [8, "#db5f3c", "8 and more"]];
const LAND = ["#8fb28a", "#b6c894", "#dcd9a4", "#e0bd80", "#c99563", "#a8704c"], WIND = ["#b9d9e6", "#83bcd2", "#4c99b8", "#21728f", "#0d4a63"], BLOCK = ["#e8c9a0", "#b9d3b0", "#d5c0dc", "#a9cfd6", "#ecd98f", "#dcb3ad"];

/** Draws the analysis plates for one site. Heavy sums run in a worker; this only paints. */
export class Plates {
  private worker: Worker | null = null; private waiting = new Map<number, { ok: (v: never) => void; no: (e: Error) => void }>(); private id = 0;
  private maps: Partial<Record<Theme, HTMLCanvasElement>> = {}; private measured?: Promise<Measured>; private climate?: Promise<Climate>; private memo = new Map<string, Promise<unknown>>();
  readonly relief: THREE.BufferGeometry;
  constructor(private site: SiteModel, private ground: Ground, private b: ReturnType<typeof buildingsMesh>, private sunpath: () => THREE.Object3D, private traffic: () => TrafficView) { this.relief = disc(site.radius, ground); }

  private ask<K extends Job["job"]>(job: { job: K; suns?: Sun[] }): Promise<Results[K]> {
    const k = JSON.stringify(job), had = this.memo.get(k); if (had) return had as Promise<Results[K]>;
    const s = this.site, first = !this.worker;
    if (!this.worker) {
      this.worker = new Worker(new URL("../geo/analysis.worker.ts", import.meta.url));
      this.worker.onmessage = (e: MessageEvent<{ id: number; value?: never; error?: string }>) => { const w = this.waiting.get(e.data.id); this.waiting.delete(e.data.id); if (e.data.error) w?.no(new Error(e.data.error)); else w?.ok(e.data.value as never); };
      this.worker.onerror = () => { this.waiting.forEach((w) => w.no(new Error("This analysis could not run in your browser."))); this.waiting.clear(); };
    }
    let input: Input | undefined;
    if (first) {
      const n = s.radius > 450 ? 384 : 320, FOOT = ["footway", "path", "steps", "track", "cycleway", "pedestrian", "bridleway"], ground = new Float32Array(n * n); for (let i = 0; i < n * n; i++) ground[i] = this.ground(at(n, s.radius, Math.floor(i / n), i % n));
      input = { radius: s.radius, n, ground, buildings: s.buildings.map((b) => ({ rings: b.rings, h: b.h, home: b.use === "residential" || b.use === "unknown" })), trees: s.trees, roads: s.roads.filter((r) => !r.tunnel && r.c !== "standard_gauge").map((r) => ({ line: r.line, w: r.w, walk: !r.bridge && r.c !== "motorway", drive: !r.bridge && !FOOT.includes(r.c) })) };
    }
    const id = ++this.id, p = new Promise<Results[K]>((ok, no) => { this.waiting.set(id, { ok, no }); this.worker!.postMessage({ id, input, job: job as Job }); }); this.memo.set(k, p); p.catch(() => this.memo.delete(k)); if (this.memo.size > 40) this.memo.delete(this.memo.keys().next().value!); return p;
  }
  private getClimate() { return (this.climate ??= fetch(`/api/climate?lat=${this.site.frame.lat.toFixed(2)}&lon=${this.site.frame.lon.toFixed(2)}`).then((r) => { if (!r.ok) throw new Error("The climate record did not load. Try again in a minute."); return r.json() as Promise<Climate>; }).catch((e) => { this.climate = undefined; throw e; })); }
  private getMeasured() { return (this.measured ??= loadMeasured(this.site.frame, this.site.radius).catch((e) => { this.measured = undefined; throw e; })); }

  // ---------------------------------------------------------------- painting
  private px = (p: P) => [((p[0] + this.site.radius) / this.site.radius / 2) * N, ((this.site.radius - p[1]) / this.site.radius / 2) * N] as const;
  private canvas() { const c = document.createElement("canvas"); c.width = c.height = N; return [c, c.getContext("2d")!] as const; }
  /** Streets on a plain sheet: the same quiet backdrop under every plate, so places can be recognised. */
  private base(t: Theme) {
    const had = this.maps[t]; if (had) return had; const [c, x] = this.canvas(), k = N / this.site.radius / 2; x.fillStyle = INK[t].base; x.fillRect(0, 0, N, N); x.strokeStyle = INK[t].road; x.lineCap = x.lineJoin = "round";
    for (const r of this.site.roads) if (!r.tunnel) { x.lineWidth = Math.max(1, r.w * k); x.beginPath(); r.line.forEach((p, i) => (i ? x.lineTo(...this.px(p)) : x.moveTo(...this.px(p)))); x.stroke(); }
    return (this.maps[t] = c);
  }
  /** Building outlines, drawn once per colour and then copied. One path per building: a single path for the whole site takes longer with every outline added to it. */
  private solids(x: CanvasRenderingContext2D, color: string) {
    let c = this.prints.get(color);
    if (!c) { // the outlines are cut out of one master print, so another colour or strength is a single fill
      const [k, y] = this.canvas(); if (!this.master) { this.master = this.canvas(); this.ink(0, this.site.buildings.length); } y.drawImage(this.master[0], 0, 0); y.globalCompositeOperation = "source-in"; y.fillStyle = color; y.fillRect(0, 0, N, N); this.prints.set(color, (c = k)); }
    x.drawImage(c, 0, 0);
  }
  private prints = new Map<string, HTMLCanvasElement>(); private master?: readonly [HTMLCanvasElement, CanvasRenderingContext2D];
  private ink(from: number, to: number) { const y = this.master![1]; y.fillStyle = "#000"; for (const b of this.site.buildings.slice(from, to)) { y.beginPath(); for (const r of b.rings) { r.forEach((p, i) => (i ? y.lineTo(...this.px(p)) : y.moveTo(...this.px(p)))); y.closePath(); } y.fill("evenodd"); } }
  /** What all plates share, made a little at a time. `rest` waits for a free moment between the pieces. */
  async prepare(t: Theme, rest: () => Promise<void>) { if (!this.maps[t]) { await rest(); this.base(t); } if (!this.master) { this.master = this.canvas(); for (let i = 0; i < this.site.buildings.length; i += 500) { await rest(); this.ink(i, i + 500); } } }
  private sheet(t: Theme, draw: (x: CanvasRenderingContext2D) => void = () => {}) {
    const [c, x] = this.canvas(); x.drawImage(this.base(t), 0, 0); draw(x); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8;
    return new THREE.Mesh(this.relief, new THREE.MeshBasicMaterial({ map: m, toneMapped: false, side: THREE.DoubleSide }));
  }
  /** Colour a grid. Streets stay faintly visible through it. */
  private field(x: CanvasRenderingContext2D, n: number, color: (i: number) => string | null, o: { smooth?: boolean; alpha?: number } = {}) {
    const c = document.createElement("canvas"); c.width = c.height = n; const y = c.getContext("2d")!, im = y.createImageData(n, n), q = new THREE.Color(), seen = new Map<string, number[]>();
    for (let i = 0; i < n * n; i++) { const v = color(i); if (!v) continue; let a = seen.get(v); if (!a) { q.set(v).convertLinearToSRGB(); seen.set(v, (a = [q.r * 255, q.g * 255, q.b * 255])); } im.data[i * 4] = a[0]; im.data[i * 4 + 1] = a[1]; im.data[i * 4 + 2] = a[2]; im.data[i * 4 + 3] = 255; }
    y.putImageData(im, 0, 0); x.globalAlpha = o.alpha ?? 0.88; x.imageSmoothingEnabled = o.smooth !== false; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, N, N); x.globalAlpha = 1;
  }
  private sample(n: number, f: (p: P) => number) { const R = this.site.radius, o = new Float32Array(n * n); for (let i = 0; i < o.length; i++) { const p = at(n, R, Math.floor(i / n), i % n); o[i] = Math.hypot(...p) > R * 1.02 ? NaN : f(p); } return o; }
  /** The site's own buildings again, in other colours. Shares the big buffers with the model. */
  private tinted(color: (i: number) => string, storeys = false) {
    const s = this.b.geometry, g = new THREE.BufferGeometry(), n = s.getAttribute("position").count, a = new Uint8Array(n * 3), q = new THREE.Color(); for (const k of ["position", "normal", "aWall", "aTall"]) g.setAttribute(k, s.getAttribute(k)); g.setIndex(s.index);
    this.site.buildings.forEach((_, i) => { q.set(color(i)); for (let v = this.b.verts[i]; v < this.b.verts[i + 1]; v++) { a[v * 3] = q.r * 255; a[v * 3 + 1] = q.g * 255; a[v * 3 + 2] = q.b * 255; } }); g.setAttribute("color", new THREE.Uint8BufferAttribute(a, 3, true));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    if (storeys) m.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aWall; attribute float aTall; varying vec2 vWall; varying float vTall;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall=aWall; vTall=aTall;"); h.fragmentShader = h.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vWall; varying float vTall;").replace("#include <color_fragment>", "#include <color_fragment>\nif(vWall.x>=0.){ float y=vWall.y/(vTall/max(1.,floor(vTall/3.2+.5))), w=fwidth(y); float gap=1.-smoothstep(.1,.1+w*1.5,fract(y)); diffuseColor.rgb*=1.-.62*gap*(1.-smoothstep(.25,.7,w)); }"); };
    return new THREE.Mesh(g, m);
  }
  private pins(list: { at: P; color: string }[]) {
    if (!list.length) return []; const R = this.site.radius, s = R * 0.016, h = R * 0.075, ball = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ roughness: 0.55 }), list.length), stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.16, 1, 5), new THREE.MeshStandardMaterial({ color: 0x8b9791 }), list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    list.forEach((p, i) => { const y = this.ground(p.at); ball.setMatrixAt(i, m.compose(new THREE.Vector3(p.at[0], y + h, -p.at[1]), q, new THREE.Vector3(s, s, s))); ball.setColorAt(i, c.set(p.color)); stem.setMatrixAt(i, m.compose(new THREE.Vector3(p.at[0], y + h / 2, -p.at[1]), q, new THREE.Vector3(s, h, s))); }); return [stem, ball];
  }

  /** One of each kind of surface the plates use, made ready while the site loads. */
  samples(): THREE.Object3D[] { const c = document.createElement("canvas"); c.width = c.height = 2; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.BoxGeometry(), pin = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.55 }), 1); pin.setColorAt(0, new THREE.Color()); return [new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide })), this.tinted(() => "#fff", true), this.tinted(() => "#fff"), pin, new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8b9791 }), 1), new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: 0.5 })), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })), new THREE.Mesh(g, new THREE.MeshBasicMaterial())]; }

  // ---------------------------------------------------------------- the plates
  async build(k: AnalysisKey, t: Theme, o: Settings): Promise<{ objects: THREE.Object3D[]; info: PlateInfo }> {
    const s = this.site, R = s.radius, bs = s.buildings, ink = INK[t], none = (note: string) => ({ objects: [this.sheet(t, (x) => this.solids(x, ink.solid))], info: { legend: [], fact: "", note } as PlateInfo }), one = (m: THREE.Object3D, legend: PlateInfo["legend"], fact: string) => ({ objects: [m], info: { legend, fact } });
    const suns = (day: string, step: number, w: (alt: number) => number): Sun[] => { const d = daylight(day, s.frame.lat, s.frame.lon), out: Sun[] = []; for (let m = d.rise + step / 2; m < d.set; m += step) { const p = sunPosition(istInstant(day, m), s.frame.lat, s.frame.lon); if (p.altitude > 2 * rad) out.push({ az: p.azimuth, alt: p.altitude, weight: w(p.altitude) }); } return out; };
    switch (k) {
      case "under": {
        // The sheet lies deep; street level is `top` above it. Depth is stretched so it can be read.
        const E = R / 130, top = 19 * E, wide = Math.max(1, R / 260), deep = (p: P, d: number) => this.ground(p) + top - d * E, len = (l: P[]) => l.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), km = (v: number) => (v < 950 ? `${nf(Math.round(v / 10) * 10)} m` : `${nf(v / 1000, 1)} km`);
        const runs = (line: P[]): P[][] => { const o: P[][] = []; let c: P[] = []; line.forEach((a, i) => { const b = line[i + 1], N = b ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10)) : 1; for (let k = 0; k < N; k++) { const p: P = b ? [a[0] + ((b[0] - a[0]) * k) / N, a[1] + ((b[1] - a[1]) * k) / N] : a; if (Math.hypot(...p) <= R) c.push(p); else { if (c.length > 1) o.push(c); c = []; } } }); if (c.length > 1) o.push(c); return o; };
        const sewers = o.sewers ? await loadSewers(s.frame, R) : [], cast: { l: P[]; w: number }[] = [], legend: PlateInfo["legend"] = [], out: THREE.Object3D[] = [], said: string[] = [], put = (m: Mesher, color: string) => { if (m.count) out.push(new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ color, roughness: 0.5 }))); };
        for (const [k, color, w, d, label] of [["primary", "#1b6f9c", 6, 3, "Main stormwater drain"], ["secondary", "#5bb0cf", 3.4, 2, "Side stormwater drain"]] as const) {
          const m = new Mesher(), arrows = new Mesher(); let L = 0; for (const q of s.drains.filter((x) => x.k === k)) for (const r of runs(q.line)) { L += len(r); cast.push({ l: r, w }); const down = this.ground(r[0]) >= this.ground(r[r.length - 1]) ? r : [...r].reverse(); tube(m, down.map((p) => [p[0], deep(p, d), p[1]]), w * wide * 0.5, 4); for (let i = 5; i + 1 < down.length; i += 9) { const a = down[i], b = down[i + 1], h = w * wide; tube(arrows, [[a[0], deep(a, d) + h * 0.8, a[1]], [a[0] + ((b[0] - a[0]) / 10) * h * 1.6, deep(b, d) + h * 0.8, a[1] + ((b[1] - a[1]) / 10) * h * 1.6]], h * 0.55, 4, 0.02); } }
          if (L) { put(m, color); put(arrows, t === "dark" ? "#eaf6fa" : "#0d3a52"); legend.push([color, `${label}, ${km(L)}`]); }
        }
        if (legend.length) said.push("Arrows follow the fall of the ground.");
        for (const [lo, hi, color, w, d, label] of [[0, 151, "#d8a366", 1.1, 2, "Sewer up to 150 mm"], [151, 300, "#b06f2c", 1.6, 3, "Sewer, 150 to 300 mm"], [300, 1e9, "#6f3d10", 2.8, 5, "Sewer, 300 mm and above"]] as const) { const m = new Mesher(); let L = 0; for (const q of sewers) if (q.d >= lo && q.d < hi) for (const r of runs(q.line)) { L += len(r); cast.push({ l: r, w }); tube(m, r.map((p) => [p[0], deep(p, d), p[1]]), w * wide * 0.6, 6); } if (L) { put(m, color); legend.push([color, `${label}, ${km(L)}`]); } }
        const lines = new Map<string, { c: string; L: number; m: Mesher }>(); for (const q of s.metro) if (q.underground) for (const r of runs(q.line)) { const e = lines.get(q.l) ?? { c: q.color, L: 0, m: new Mesher() }; lines.set(q.l, e); e.L += len(r); cast.push({ l: r, w: 6 }); tube(e.m, r.map((p) => [p[0], deep(p, 16), p[1]]), 3.2 * wide, 10); } for (const [l, e] of lines) { put(e.m, e.c); legend.push([e.c, `${l} Line tunnel`]); }
        // what lies under each pipe, and the block of soil it runs through
        out.unshift(this.sheet(t, (x) => { this.solids(x, ink.solid); const [k, y] = this.canvas(); y.strokeStyle = "#0a1410"; y.lineCap = y.lineJoin = "round"; for (const { l, w } of cast) { y.lineWidth = Math.max(4, (w * wide * N) / R / 2); y.beginPath(); l.forEach((p, i) => (i ? y.lineTo(...this.px(p)) : y.moveTo(...this.px(p)))); y.stroke(); } x.globalAlpha = 0.32; x.filter = "blur(3px)"; x.drawImage(k, 0, 0); x.filter = "none"; x.globalAlpha = 1; })); // blurred once as a whole: blurring every pipe on its own froze the page for a second or two
        let low = Infinity; for (let a = 0; a < 48; a++) low = Math.min(low, this.ground([Math.cos(a / 7.64) * R, Math.sin(a / 7.64) * R])); const soil = new THREE.Mesh(skirt(R, (p) => this.ground(p) + top, low), new THREE.MeshBasicMaterial({ color: t === "dark" ? 0x8f7a5e : 0x9a7b52, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })), edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 128 }, (_, i) => { const a = (i / 128) * 2 * Math.PI, p: P = [Math.cos(a) * R, Math.sin(a) * R]; return new THREE.Vector3(p[0], this.ground(p) + top, -p[1]); })), new THREE.LineBasicMaterial({ color: t === "dark" ? 0xd8c7a8 : 0x6f5532 })); soil.renderOrder = 5; out.push(soil, edge);
        if (!o.sewers) said.push("Sewers are not shown: this server does not have BWSSB\u2019s files yet."); else if (!sewers.length) said.push("No BWSSB sewer is mapped here."); if (!legend.length) return { objects: out, info: { legend, fact: "", note: `No drain, sewer or tunnel is mapped under this circle. ${said.join(" ")}` } }; return { objects: out, info: { legend, fact: said.join(" ") } };
      }
      case "blocks": {
        const b = await this.ask({ job: "blocks" }), whole = b.list.filter((x) => x.whole && x.area > 200);
        return one(this.sheet(t, (x) => { this.field(x, b.n, (i) => { const l = b.label[i]; return l && b.list[l - 1].area > 60 ? BLOCK[(l * 7) % BLOCK.length] : null; }, { alpha: t === "dark" ? 0.8 : 0.95 }); this.solids(x, "rgba(20,32,27,.17)"); }), [], whole.length ? `${nf(whole.length)} whole blocks, typically ${nf(median(whole.map((x) => x.area)) / 1e4, 2)} hectares each.` : "No block lies wholly inside this circle.");
      }
      case "use": { const n = new Map<string, number>(); for (const b of bs) { const u = b.use in USE ? b.use : "unknown"; n.set(u, (n.get(u) ?? 0) + 1); } return { objects: [this.sheet(t), this.tinted((i) => (USE[bs[i].use] ?? USE.unknown).color)], info: { legend: [...n].sort((a, b) => +(a[0] === "unknown") - +(b[0] === "unknown") || b[1] - a[1]).map(([u, c]) => [USE[u].color, `${USE[u].label}, ${nf(c)}`]), fact: `A use is known for ${nf((1 - (n.get("unknown") ?? 0) / Math.max(1, bs.length)) * 100)}% of buildings here, often from the area around them.` } }; }
      case "height": { const b: Bin[] = HEIGHT_RAMP.map((c, i) => [i ? HEIGHT_STOPS[i - 1] + (HEIGHT_STOPS[i] - HEIGHT_STOPS[i - 1]) / 2 : 0, c, ""]), L = b.map((x, i) => [x[1], i === 0 ? `Under ${b[1][0]} m` : i === b.length - 1 ? `${x[0]} m and above` : `${x[0]} to ${b[i + 1][0]} m`] as [string, string]), h = bs.map((x) => x.h); return { objects: [this.sheet(t), this.tinted((i) => bin(b, bs[i].h)!)], info: { legend: L, fact: bs.length ? `Typically ${nf(median(h), 1)} m. The tallest is about ${nf(h.reduce((a, v) => Math.max(a, v), 0))} m.` : "No buildings here." } }; }
      case "floors": { const f = bs.map((b) => floorsOf(b.h)); return { objects: [this.sheet(t), this.tinted((i) => bin(FLOORS, f[i])!, true)], info: { legend: key(FLOORS), fact: bs.length ? `Typically ${nf(median(f))}. ${nf(f.filter((v) => v > 4).length)} of ${nf(f.length)} buildings look taller than 4 floors.` : "No buildings here." } }; }
      case "density": {
        const { m, far } = await this.ask({ job: "density" }), ids = [...far.keys()].filter((i) => far[i] > 0.02), w = (2 * R) / m, M = new THREE.Matrix4(), c = new THREE.Color(), box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), Math.max(1, ids.length)); box.count = ids.length;
        ids.forEach((i, j) => { const p = at(m, R, Math.floor(i / m), i % m), h = 1 + far[i] * R * 0.055, y = this.ground(p); box.setMatrixAt(j, M.compose(new THREE.Vector3(p[0], y + h / 2, -p[1]), new THREE.Quaternion(), new THREE.Vector3(w * 0.88, h, w * 0.88))); box.setColorAt(j, c.set(bin(FAR, far[i])!)); });
        const v = [...far].filter((x) => !Number.isNaN(x)); return { objects: [this.sheet(t), box], info: { legend: key(FAR), fact: `About ${nf(v.reduce((a, x) => a + x, 0) / Math.max(1, v.length), 2)} m² of floor for every m² of land. The densest square has ${nf(v.reduce((a, x) => Math.max(a, x), 0), 1)}.` } };
      }
      case "business": case "facility": {
        const all: Place[] = k === "facility" ? [...s.places, ...s.bus, ...s.stations] : s.places, n = new Map<string, number>(), pins: { at: P; color: string }[] = []; for (const p of all) { const g = placeGroup(p.c); if (g?.kind !== k) continue; n.set(g.id, (n.get(g.id) ?? 0) + 1); pins.push({ at: p.at, color: g.color }); }
        return { objects: [this.sheet(t, (x) => this.solids(x, ink.solid)), ...this.pins(pins)], info: { legend: PLACE_GROUPS.filter((g) => n.has(g.id)).map((g) => [g.color, `${g.label}, ${nf(n.get(g.id)!)}`]), fact: pins.length ? `${nf(pins.length)} mapped inside the circle.` : "None mapped inside the circle." } };
      }
      case "walk": {
        const w = await this.ask({ job: "walk" }), q = N / R / 2, ok = w.filter((p) => p.d < Infinity), len = (a: typeof w) => a.reduce((v, p) => v + Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1]), 0), far = ok.reduce((a, p) => Math.max(a, p.d), 0) / 80;
        return one(this.sheet(t, (x) => { this.solids(x, ink.solid); x.lineCap = "round"; for (const p of w) { if (p.d === Infinity) continue; x.strokeStyle = bin(MINUTES, p.d / 80)!; x.lineWidth = Math.max(5, p.w * q); x.beginPath(); x.moveTo(...this.px(p.a)); x.lineTo(...this.px(p.b)); x.stroke(); } x.fillStyle = "#e0457b"; x.strokeStyle = "#fff"; x.lineWidth = 5; x.beginPath(); x.arc(N / 2, N / 2, 14, 0, 7); x.fill(); x.stroke(); }), key(MINUTES.filter((b) => b[0] < Math.max(2, far))), w.length ? `${nf((len(ok) / Math.max(1, len(w))) * 100)}% of the street length here can be reached without leaving the circle. The farthest point takes ${nf(far)} minutes.` : "No streets are mapped here.");
      }
      case "traffic": {
        const v = this.traffic(); await v.ready; const i = v.info!, q = N / R / 2, w = [13, 12, 10.5, 8.5, 6.5, 4.5, 4.2, 4, 3, 3.5];
        return one(this.sheet(t, (x) => { this.solids(x, ink.solid); x.lineCap = x.lineJoin = "round"; [...v.streets.keys()].sort((a, b) => v.streets[b].c - v.streets[a].c).forEach((k) => { const c = flowColor(v.flow![k]), s = v.streets[k]; if (!c) return; x.strokeStyle = c; x.globalAlpha = s.c > 4 ? 0.55 : 1; x.lineWidth = Math.max(4, w[s.c] * q); x.beginPath(); s.line.forEach((p, j) => (j ? x.lineTo(...this.px(p)) : x.moveTo(...this.px(p)))); x.stroke(); }); x.globalAlpha = 1; }), FLOW.map(([, c, l]) => [c, l]), `At ${o.hour}: about ${nf(Math.round(i.stats.vehicles / 10) * 10)} vehicles, with ${nf(i.stats.jammed * 100)}% of them standing.${i.worst[0] && i.worst[0][1] < 0.6 ? ` Slowest here: ${i.worst.slice(0, 2).map((z) => z[0]).join(" and ")}.` : ""}`);
      }
      case "people": {
        const [{ floorPerPerson: q }, { m, far }] = await Promise.all([this.getMeasured(), this.ask({ job: "homes" })]); if (!(q > 0)) return none("The population figure is missing on this server."); const ha = [...far].map((f) => (f * 1e4) / q), v = ha.filter((x) => !Number.isNaN(x)), all = (v.reduce((a, x) => a + x, 0) / Math.max(1, v.length)) * ((Math.PI * R * R) / 1e4);
        return one(this.sheet(t, (x) => { this.field(x, m, (i) => bin(PEOPLE, ha[i]), { smooth: false, alpha: 0.85 }); this.solids(x, "rgba(20,32,27,.16)"); }), key(PEOPLE), all < 50 ? "Hardly anyone seems to live inside the circle." : `Very roughly ${nf(all < 1000 ? Math.round(all / 50) * 50 : Math.round(all / 500) * 500)} people live inside the circle.`);
      }
      case "contours": {
        const z = this.sample(160, (p) => s.elevation(p)), v = [...z].filter((x) => !Number.isNaN(x)), lo = v.reduce((a, x) => Math.min(a, x), Infinity), hi = v.reduce((a, x) => Math.max(a, x), -Infinity), st = (hi - lo) / LAND.length || 1;
        return one(this.sheet(t, (x) => { this.field(x, 160, (i) => (Number.isNaN(z[i]) ? null : LAND[Math.min(LAND.length - 1, Math.floor((z[i] - lo) / st))]), { alpha: 0.8 }); for (const c of s.contours) { x.strokeStyle = "#5d3417"; x.globalAlpha = c.e % 20 ? 0.6 : 1; x.lineWidth = c.e % 20 ? 2 : 4; x.beginPath(); c.line.forEach((p, i) => (i ? x.lineTo(...this.px(p)) : x.moveTo(...this.px(p)))); x.stroke(); } x.globalAlpha = 1; }), LAND.map((c, i) => [c, `${nf(lo + i * st)} to ${nf(lo + (i + 1) * st)} m`]), `From ${nf(lo)} m to ${nf(hi)} m above sea level, a rise of ${nf(hi - lo)} m.`);
      }
      case "slope": { const n = 96, z = new Float32Array(n * n); for (let i = 0; i < z.length; i++) z[i] = s.elevation(at(n, R, Math.floor(i / n), i % n)); const g = slope(z, n, (2 * R) / n), v = [...g].filter((_, i) => Math.hypot(...at(n, R, Math.floor(i / n), i % n)) < R); return one(this.sheet(t, (x) => { this.field(x, n, (i) => bin(SLOPE, g[i])); this.solids(x, "rgba(20,32,27,.13)"); }), key(SLOPE), `Typically ${nf(median(v), 1)}%, and ${nf(v.reduce((a, x) => Math.max(a, x), 0))}% at the steepest.`); }
      case "flood": { const r = await loadRisk(), v = this.sample(160, (p) => riskAt(r, ...s.frame.to(p))?.score ?? NaN), q = v.map((x) => concern(x, o.rain)), d = [...q].filter((x) => !Number.isNaN(x)); return d.length ? one(this.sheet(t, (x) => { this.field(x, 160, (i) => { const c = CONCERN.findLast((b) => q[i] >= b.at); return c ? `rgb(${c.color.join(",")})` : null; }); this.solids(x, "rgba(20,32,27,.2)"); }), CONCERN.map((c) => [`rgb(${c.color.join(",")})`, c.label]), `With ${o.rain} mm of rain in a day, ${nf((d.filter((x) => x >= 0.6).length / d.length) * 100)}% of the ground here ranks high or severe.`) : none("The waterlogging map covers the Greater Bengaluru area. This site is outside it."); }
      case "heat": { const m = await this.getMeasured(), v = this.sample(128, m.heat), d = [...v].filter((x) => !Number.isNaN(x)); return d.length ? one(this.sheet(t, (x) => { this.field(x, 128, (i) => bin(HEAT, v[i]), { alpha: 0.84 }); this.solids(x, "rgba(20,32,27,.15)"); }), key(HEAT), `Typically ${nf(median(d), 1)} °C, with ${nf(d.reduce((a, x) => Math.max(a, x), -99) - d.reduce((a, x) => Math.min(a, x), 99), 1)} °C between the coolest and hottest ground.`) : none("There was no clear satellite view of this spot."); }
      case "vegetation": { const m = await this.getMeasured(), v = this.sample(160, m.ndvi), d = [...v].filter((x) => !Number.isNaN(x)); return d.length ? one(this.sheet(t, (x) => { this.field(x, 160, (i) => bin(GREENNESS, v[i])); this.solids(x, "rgba(20,32,27,.12)"); }), key(GREENNESS), `${nf((d.filter((x) => x >= 0.4).length / d.length) * 100)}% of the circle is clearly green in the dry season.`) : none("There was no clear satellite view of this spot."); }
      case "shadow": {
        const p = sunPosition(istInstant(o.day, o.minutes), s.frame.lat, s.frame.lon); if (p.altitude < 2 * rad) return none("The sun is down, or almost down, at the time set in the Sun panel.");
        const v = await this.ask({ job: "shadow", suns: [{ az: p.azimuth, alt: p.altitude, weight: 1 }] }), n = Math.sqrt(v.length), open = within(v, n, R);
        return one(this.sheet(t, (x) => { this.field(x, n, (i) => (v[i] === 0 ? "#34425f" : v[i] === 1 ? "#f6dc94" : null), { alpha: 0.85 }); this.solids(x, ink.solid); }), [["#34425f", "In shade"], ["#f6dc94", "In the sun"], [ink.solid, "Buildings"]], `${nf((open.filter((x) => x === 0).length / Math.max(1, open.length)) * 100)}% of the open ground is in shade.`);
      }
      case "sunlight": { const v = await this.ask({ job: "sunlight", suns: suns(o.day, 20, () => 1 / 3) }), n = Math.sqrt(v.length), open = within(v, n, R); return one(this.sheet(t, (x) => { this.field(x, n, (i) => bin(HOURS, v[i]), { alpha: 0.9 }); this.solids(x, ink.solid); }), key(HOURS), `Open ground typically gets ${nf(median(open), 1)} hours if the sky is clear.`); }
      case "sky": { const v = await this.ask({ job: "sky" }), n = Math.sqrt(v.length), open = within(v, n, R); return one(this.sheet(t, (x) => { this.field(x, n, (i) => bin(SKY, v[i]), { alpha: 0.92 }); this.solids(x, ink.solid); }), key(SKY), `From a typical spot on the ground, ${nf(median(open) * 100)}% of the sky is open.`); }
      case "roofs": {
        const c = await this.getClimate(); if (!c.sun) return none("The sunshine record did not load."); const y = new Date().getFullYear() - 1, months = Array.from({ length: 12 }, (_, i) => suns(`${y}-${String(i + 1).padStart(2, "0")}-15`, 60, Math.sin)).flat(), v = await this.ask({ job: "roofs", suns: months }), kwh = [...v].map((x) => x * c.sun!.direct + c.sun!.diffuse);
        return { objects: [this.sheet(t), this.tinted((i) => bin(ROOF, kwh[i] / (c.sun!.direct + c.sun!.diffuse)) ?? "#9aa5a0")], info: { legend: [...key(ROOF), ...(kwh.some(Number.isNaN) ? [["#9aa5a0", "Too small to measure"] as [string, string]] : [])], fact: `A typical roof here receives ${nf(Math.round(median(kwh) / 10) * 10)} kWh on each m² in a year, before panel losses.` } };
      }
      case "wind": {
        const c = await this.getClimate(), tot = c.rose.map((b) => b.reduce((a, v) => a + v, 0)), max = Math.max(...tot), D = ["north", "north-northeast", "northeast", "east-northeast", "east", "east-southeast", "southeast", "south-southeast", "south", "south-southwest", "southwest", "west-southwest", "west", "west-northwest", "northwest", "north-northwest"];
        return one(this.sheet(t, (x) => {
          this.solids(x, ink.road); x.translate(N / 2, N / 2); const r0 = N * 0.04, r1 = N * 0.38; x.strokeStyle = ink.line; x.lineWidth = 2; for (const f of [0.5, 1]) { x.beginPath(); x.arc(0, 0, r0 + (r1 - r0) * f, 0, 7); x.stroke(); }
          c.rose.forEach((b, i) => { let a = r0; const m = (i * 22.5 - 90) * rad; b.forEach((v, j) => { const q = a + (v / max) * (r1 - r0); x.fillStyle = WIND[j]; x.beginPath(); x.arc(0, 0, a, m - 0.16, m + 0.16); x.arc(0, 0, q, m + 0.16, m - 0.16, true); x.fill(); a = q; }); });
          x.fillStyle = ink.text; x.font = "700 54px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; ["N", "E", "S", "W"].forEach((l, i) => x.fillText(l, [0, 1, 0, -1][i] * N * 0.44, [-1, 0, 1, 0][i] * N * 0.44)); x.setTransform(1, 0, 0, 1, 0, 0);
        }), SPEED_BANDS.map((b, i) => [WIND[i], i + 1 < SPEED_BANDS.length ? `${b} to ${SPEED_BANDS[i + 1]} m/s` : `${b} m/s and above`]), `Most often from the ${D[tot.indexOf(max)]}, ${nf(max * 100)}% of hours. Bars point to where the wind comes from.`);
      }
      case "sunpath": { const d = daylight(o.day, s.frame.lat, s.frame.lon), g = this.sunpath(); g.scale.setScalar(0.86); return { objects: [this.sheet(t, (x) => this.solids(x, ink.solid)), g], info: { legend: [["#e2574c", "21 June"], ["#e8b04b", "20 March"], ["#3f8fd2", "21 December"]], fact: `On the chosen day the sun is up for ${Math.floor((d.set - d.rise) / 60)} hours ${(d.set - d.rise) % 60} minutes. Dots mark the hours.` } }; }
    }
  }
  dispose() { this.worker?.terminate(); this.worker = null; this.waiting.clear(); this.relief.dispose(); }
}
