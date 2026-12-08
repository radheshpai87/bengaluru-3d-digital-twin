import type { VectorTileLayer } from "@mapbox/vector-tile";
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapGL } from "maplibre-gl";
import * as THREE from "three";
import { toMercator } from "../geo/geometry";
import { loadTile } from "../geo/tiles";
import { SCENE, type Theme } from "./palette";

const W = 2 * 20037508.342789244, MIN_ZOOM = 14, MAX_TILES = 16, SUN = [-0.5, -0.7, 1.1] as const;
type Lobe = [x: number, y: number, z: number, wide: number, tall: number];
/** Three habits seen on Bengaluru's streets: a spreading rain tree, a round mango, a tall narrow one. The data has heights, not species, so which tree gets which is only for variety. */
const HABITS: { stem: number; lobes: Lobe[] }[] = [
  { stem: 0.5, lobes: [[0.02, 0, 0.74, 0.4, 0.25], [0.27, 0.07, 0.6, 0.25, 0.19], [-0.21, 0.2, 0.62, 0.25, 0.19], [-0.05, -0.28, 0.58, 0.24, 0.18]] },
  { stem: 0.42, lobes: [[0, 0, 0.64, 0.41, 0.31], [0.08, 0.05, 0.86, 0.24, 0.15], [-0.22, -0.15, 0.52, 0.25, 0.2]] },
  { stem: 0.36, lobes: [[0, 0, 0.5, 0.37, 0.23], [0.04, -0.03, 0.7, 0.29, 0.2], [-0.02, 0.03, 0.88, 0.18, 0.14]] },
];

/** A low-poly tree, one unit tall and one wide, with z up. Flat faces catch the light one by one; the underside is dark. */
export function cityTree({ stem, lobes }: (typeof HABITS)[number], fine: boolean): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], bark: number[] = [], face = (t: THREE.Vector3[], s: number, b: number) => { for (const v of t) { pos.push(v.x, v.y, v.z); col.push(s, s, s); bark.push(b); } };
  const r = fine ? 0.045 : 0.055, n = fine ? 5 : 3, ring = (z: number, k: number) => Array.from({ length: n }, (_, i) => new THREE.Vector3(Math.cos((i / n) * 2 * Math.PI) * r * k, Math.sin((i / n) * 2 * Math.PI) * r * k, z)), a = ring(0, 1.25), b = ring(stem + 0.08, 0.7);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([a[i], a[j], b[j]], 1, 1); face([a[i], b[j], b[i]], 1, 1); }
  (fine ? lobes : lobes.slice(0, 2)).forEach(([x, y, z, w, h], i) => {
    const g = new THREE.IcosahedronGeometry(1, fine && i === 0 ? 1 : 0), p = g.getAttribute("position"), k = fine ? 1 : 1.12, v = (q: number) => { const e = new THREE.Vector3().fromBufferAttribute(p, q), d = 1 + 0.13 * Math.sin(e.x * 7 + i * 2) * Math.cos(e.y * 6 + e.z * 5 + i); return new THREE.Vector3(x + e.x * w * k * d, y + e.y * w * k * d, z + e.z * h * k * d); };
    for (let q = 0; q < p.count; q += 3) { const t = [v(q), v(q + 1), v(q + 2)], m = (t[0].z + t[1].z + t[2].z) / 3; face(t, THREE.MathUtils.mapLinear(m, 0.35, 1, 0.6, 1.12), 0); } g.dispose();
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("bark", new THREE.Float32BufferAttribute(bark, 1)); g.computeVertexNormals(); return g;
}
/** A soft patch of shade, so a tree stands on the ground and does not float over it. */
function patch() { const pos: number[] = [], col: number[] = [], N = 9, at = (i: number) => [Math.cos((i / N) * 2 * Math.PI) * 0.6, Math.sin((i / N) * 2 * Math.PI) * 0.6, 0]; for (let i = 0; i < N; i++) { pos.push(0, 0, 0, ...at(i), ...at(i + 1)); col.push(0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4)); return g; }

export interface Spot { x: number; y: number; h: number; r: number }
/** Satellites often see one wide crown as several trees. Where crowns lie inside each other only the tallest is drawn, as in the 3D site. */
export function thin(t: Spot[]): Spot[] {
  const near = new Map<number, Spot[]>(), out: Spot[] = [], key = (a: number, b: number) => a * 4096 + b;
  for (const p of [...t].sort((a, b) => b.h - a.h)) { const a = Math.floor(p.x / 8) + 1, b = Math.floor(p.y / 8) + 1; let inside = false; for (let i = -1; i <= 1 && !inside; i++) for (let j = -1; j <= 1 && !inside; j++) inside = !!near.get(key(a + i, b + j))?.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < Math.min(8, q.h * 0.34)); if (inside) continue; const k = key(a, b), l = near.get(k); if (l) l.push(p); else near.set(k, [p]); out.push(p); }
  return out;
}

interface Plot { group: THREE.Group; x: number; y: number; k: number; size: number; z: number; born: number; trees: THREE.InstancedMesh[]; far: number }
/** Detected trees on the city map, a group per tile. They use the very tiles the map has fetched for its buildings, so both appear together. */
export class CityTrees implements CustomLayerInterface {
  readonly id = "trees-3d"; readonly type = "custom" as const; readonly renderingMode = "3d" as const;
  private map!: MapGL; private r!: THREE.WebGLRenderer; private cam = new THREE.Camera(); private scene = new THREE.Scene(); private gone = false; private last = 0; private retry: ReturnType<typeof setTimeout> | undefined; private frustum = new THREE.Frustum(); private box = new THREE.Box3();
  private fine = HABITS.map((h) => cityTree(h, true)); private plain = HABITS.map((h) => cityTree(h, false)); private shade = patch(); private grow = { value: 1 }; private mat: THREE.MeshLambertMaterial; private dim: THREE.MeshBasicMaterial;
  private tiles = new Map<string, Plot | "loading">();
  /** `still`: the loading screen is up, so trees are simply there and do not grow. */
  constructor(private theme: Theme, private still: () => boolean = () => false) {
    const c = SCENE[theme], dark = theme === "dark", bark = { value: new THREE.Color(c.trunk).multiplyScalar(dark ? 1.5 : 1.15) }, grow = this.grow;
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.dim = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity: dark ? 0.5 : 0.34 });
    this.mat.onBeforeCompile = (s) => { s.uniforms.uBark = bark; s.uniforms.uGrow = grow; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float bark; uniform vec3 uBark; uniform float uGrow;").replace("#include <color_vertex>", "#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, uBark, bark);").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed *= uGrow;"); };
    this.dim.onBeforeCompile = (s) => { s.uniforms.uGrow = grow; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uGrow;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed *= uGrow;"); };
    const sun = new THREE.DirectionalLight(0xfff4e2, dark ? 3.1 : 2.7); sun.position.set(...SUN); this.scene.add(sun, new THREE.HemisphereLight(dark ? 0xcfe3ee : 0xffffff, dark ? 0x2b4034 : 0x8d9c78, dark ? 1.9 : 1.7).translateZ(1));
  }
  onAdd(map: MapGL, gl: WebGL2RenderingContext) { this.map = map; this.r = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); this.r.autoClear = false; map.on("move", this.soon); map.on("moveend", this.load); map.on("idle", this.load); this.load(); }
  onRemove() { this.gone = true; clearTimeout(this.retry); this.map.off("move", this.soon); this.map.off("moveend", this.load); this.map.off("idle", this.load); this.tiles.forEach((t) => t !== "loading" && this.drop(t)); this.tiles.clear(); [...this.fine, ...this.plain, this.shade].forEach((g) => g.dispose()); this.mat.dispose(); this.dim.dispose(); this.r.dispose(); }
  /** Every tile in view has its trees. */
  ready() { return [...this.tiles.values()].every((t) => t !== "loading"); }
  private drop(t: Plot) { this.scene.remove(t.group); t.group.children.forEach((m) => (m as THREE.InstancedMesh).dispose()); }
  private soon = () => { const n = performance.now(); if (n - this.last > 200) this.load(); }; // trees come while you move, not after
  private load = () => {
    this.last = performance.now(); const zoom = this.map.getZoom(); if (this.gone || zoom < MIN_ZOOM || this.map.getLayoutProperty(this.id, "visibility") === "none") return;
    const Z = zoom < 15 ? 14 : 15, s = W / 2 ** Z, c = this.map.getCenter(), [mx, my] = toMercator(c.lng, c.lat), b = this.map.getBounds(), at = (lon: number, lat: number) => { const [x, y] = toMercator(lon, lat); return [Math.floor((x + W / 2) / s), Math.floor((W / 2 - y) / s)]; }, [x0, y0] = at(b.getWest(), b.getNorth()), [x1, y1] = at(b.getEast(), b.getSouth()), cx = (mx + W / 2) / s - 0.5, cy = (W / 2 - my) / s - 0.5, all: [number, number, number][] = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) all.push([x, y, Math.hypot(x - cx, y - cy)]); const want = all.sort((a, z) => a[2] - z[2]).slice(0, MAX_TILES), keep = new Set(want.map((w) => `${Z}/${w[0]}/${w[1]}`));
    for (const [x, y, far] of want) {
      const k = `${Z}/${x}/${y}`, t = this.tiles.get(k); if (t) { if (t !== "loading") this.detail(t, far); continue; } this.tiles.set(k, "loading");
      loadTile(x, y, undefined, Z).then((vt) => { if (this.gone) return; const p = this.make(vt?.layers.trees, x, y, s, Z); this.detail(p, far); this.tiles.set(k, p); this.map.triggerRepaint(); }).catch(() => { this.tiles.delete(k); if (!this.gone) { clearTimeout(this.retry); this.retry = setTimeout(this.load, 2500); } });
    }
    // the other level of detail stays until this one is complete, so no tree blinks on the way in or out
    const full = want.every((w) => { const t = this.tiles.get(`${Z}/${w[0]}/${w[1]}`); return t && t !== "loading"; }); for (const [k, v] of this.tiles) if (!keep.has(k) && v !== "loading" && (full || v.z === Z)) { this.drop(v); this.tiles.delete(k); }
  };
  /** Full trees close by, simpler ones further off. */
  private detail(t: Plot, far: number) { t.far = far; const g = t.z === 15 && far < 1.6 ? this.fine : this.plain; t.trees.forEach((m) => { m.geometry = g[m.userData.habit]; }); }
  private make(layer: VectorTileLayer | undefined, x: number, y: number, s: number, z: number): Plot {
    const ox = -W / 2 + x * s, oy = W / 2 - y * s, lat = 2 * Math.atan(Math.exp((oy - s / 2) / 6378137)) - Math.PI / 2, k = Math.cos(lat), group = new THREE.Group(), out: Plot = { group, x: ox, y: oy, k, size: s * k, z, born: this.still() ? 0 : performance.now(), trees: [], far: 0 }; if (!layer?.length) return out;
    const spots: Spot[] = []; for (let i = 0; i < layer.length; i++) { const f = layer.feature(i), p = f.loadGeometry()[0][0], u = out.size / f.extent; if (p.x >= 0 && p.y >= 0 && p.x < f.extent && p.y < f.extent) spots.push({ x: p.x * u, y: p.y * u, h: Number(f.properties.h), r: Number(f.properties.r) / 100 }); } // a tile also carries its neighbours' edge trees
    const trees = thin(spots), q = new THREE.Matrix4(), v = new THREE.Vector3(), col = new THREE.Color(), pal = SCENE[this.theme].crown, lit = this.theme === "dark" ? 0.07 : 0, wide = (t: Spot) => t.h * (0.66 + 0.28 * t.r); if (!trees.length) return out;
    HABITS.forEach((_, habit) => {
      const of = trees.filter((t) => Math.floor(t.r * 2.999) === habit); if (!of.length) return; const m = new THREE.InstancedMesh(this.plain[habit], this.mat, of.length); m.frustumCulled = false; m.userData.habit = habit;
      of.forEach((t, i) => { const w = wide(t) * (habit === 0 ? 1.12 : habit === 2 ? 0.82 : 1), j = (t.r * 97) % 1; m.setMatrixAt(i, q.makeRotationZ(t.r * 40 + i).scale(v.set(w, w, t.h)).setPosition(t.x, -t.y, 0)); m.setColorAt(i, col.set(pal[Math.floor(j * pal.length) % pal.length]).offsetHSL((j - 0.5) * 0.03, 0, (((i * 37) % 100) / 100 - 0.5) * 0.06 + lit)); }); group.add(m); out.trees.push(m);
    });
    const d = new THREE.InstancedMesh(this.shade, this.dim, trees.length); d.frustumCulled = false; trees.forEach((t, i) => { const w = wide(t) * 1.15; d.setMatrixAt(i, q.makeScale(w, w, 1).setPosition(t.x - SUN[0] * t.h * 0.22, -t.y - SUN[1] * t.h * 0.22, 0.15)); }); group.add(d);
    this.scene.add(group); return out;
  }
  render(_gl: WebGL2RenderingContext | WebGLRenderingContext, o: CustomRenderMethodInput) {
    const zoom = this.map.getZoom(); if (zoom < MIN_ZOOM) return; const P = new THREE.Matrix4().fromArray(o.defaultProjectionData.mainMatrix as unknown as number[]), now = performance.now(), fade = THREE.MathUtils.smoothstep(zoom, MIN_ZOOM, MIN_ZOOM + 0.3); this.r.resetState(); let more = false;
    const all = [...this.tiles.values()].filter((t): t is Plot => t !== "loading" && t.trees.length > 0); for (const t of all) t.group.visible = false;
    for (const t of all) {
      const u = 1 / W / t.k; this.cam.projectionMatrix = P.clone().multiply(new THREE.Matrix4().makeTranslation((t.x + W / 2) / W, (W / 2 - t.y) / W, 0)).multiply(new THREE.Matrix4().makeScale(u, -u, u)); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
      this.box.min.set(0, -t.size, 0); this.box.max.set(t.size, 0, 45); if (!this.frustum.setFromProjectionMatrix(this.cam.projectionMatrix).intersectsBox(this.box)) continue;
      const g = Math.min(1, (now - t.born) / 450); if (g < 1) more = true; this.grow.value = Math.max(0.001, fade * (1 - (1 - g) ** 3)); t.group.visible = true; this.r.render(this.scene, this.cam); t.group.visible = false;
    }
    if (more) this.map.triggerRepaint();
  }
}
