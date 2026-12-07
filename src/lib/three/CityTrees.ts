import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapGL } from "maplibre-gl";
import * as THREE from "three";
import { toMercator } from "../geo/geometry";
import { loadTile } from "../geo/tiles";
import { SCENE, type Theme } from "./palette";

const W = 2 * 20037508.342789244, Z = 15, MIN_ZOOM = 15, MAX_TILES = 14;

/** Detected trees on the city map: one instanced mesh per tile, loaded only for the tiles on screen. */
export class CityTrees implements CustomLayerInterface {
  readonly id = "trees-3d"; readonly type = "custom" as const; readonly renderingMode = "3d" as const;
  private map!: MapGL; private r!: THREE.WebGLRenderer; private cam = new THREE.Camera(); private scene = new THREE.Scene(); private geo: THREE.BufferGeometry; private mat = new THREE.MeshLambertMaterial({ flatShading: false });
  private tiles = new Map<string, { mesh: THREE.InstancedMesh | null; x: number; y: number; k: number } | "loading">(); private gone = false;
  constructor(private theme: Theme) {
    this.geo = new THREE.IcosahedronGeometry(0.5, 1); const p = this.geo.getAttribute("position"), c = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.14 * Math.sin(v.x * 17 + 2) * Math.cos(v.y * 15 + v.z * 11), s = 0.62 + 0.42 * (v.z + 0.5); p.setXYZ(i, v.x * n, v.y * n, v.z * 0.76 * n + 0.6); c.set([s, s, s], i * 3); } // z is up in this frame
    this.geo.setAttribute("color", new THREE.BufferAttribute(c, 3)); this.mat.vertexColors = true; const sun = new THREE.DirectionalLight(0xffffff, theme === "dark" ? 1.5 : 2.6); sun.position.set(-0.5, -0.7, 1.1); this.scene.add(sun, new THREE.AmbientLight(0xffffff, theme === "dark" ? 0.9 : 1.5));
  }
  onAdd(map: MapGL, gl: WebGL2RenderingContext) { this.map = map; this.r = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); this.r.autoClear = false; map.on("moveend", this.load); this.load(); }
  onRemove() { this.gone = true; this.map.off("moveend", this.load); this.tiles.forEach((t) => t !== "loading" && t.mesh?.dispose()); this.tiles.clear(); this.geo.dispose(); this.mat.dispose(); this.r.dispose(); }
  private load = () => {
    if (this.map.getZoom() < MIN_ZOOM || this.map.getLayoutProperty(this.id, "visibility") === "none") return; const c = this.map.getCenter(), [mx, my] = toMercator(c.lng, c.lat), s = W / 2 ** Z, b = this.map.getBounds(), t = (lon: number, lat: number) => { const [x, y] = toMercator(lon, lat); return [Math.floor((x + W / 2) / s), Math.floor((W / 2 - y) / s)]; }, [x0, y0] = t(b.getWest(), b.getNorth()), [x1, y1] = t(b.getEast(), b.getSouth()), cx = (mx + W / 2) / s - 0.5, cy = (W / 2 - my) / s - 0.5, want: [number, number, number][] = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) want.push([x, y, Math.hypot(x - cx, y - cy)]); want.sort((a, z) => a[2] - z[2]); const keep = new Set(want.slice(0, MAX_TILES).map((w) => `${w[0]}/${w[1]}`));
    for (const [k, v] of this.tiles) if (!keep.has(k) && v !== "loading") { if (v.mesh) { this.scene.remove(v.mesh); v.mesh.dispose(); } this.tiles.delete(k); }
    for (const [x, y] of want.slice(0, MAX_TILES)) { const k = `${x}/${y}`; if (this.tiles.has(k)) continue; this.tiles.set(k, "loading"); loadTile(x, y).then((vt) => { if (this.gone) return; this.tiles.set(k, this.make(vt?.layers.trees, x, y, s)); this.map.triggerRepaint(); }).catch(() => this.tiles.delete(k)); }
  };
  private make(layer: import("@mapbox/vector-tile").VectorTileLayer | undefined, x: number, y: number, s: number) {
    const ox = -W / 2 + x * s, oy = W / 2 - y * s, lat = 2 * Math.atan(Math.exp((oy - s / 2) / 6378137)) - Math.PI / 2, k = Math.cos(lat); if (!layer?.length) return { mesh: null, x: ox, y: oy, k };
    const m = new THREE.InstancedMesh(this.geo, this.mat, layer.length), q = new THREE.Matrix4(), col = new THREE.Color(), pal = SCENE[this.theme].crown; m.frustumCulled = false;
    for (let i = 0; i < layer.length; i++) { const f = layer.feature(i), p = f.loadGeometry()[0][0], h = Number(f.properties.h), r = Number(f.properties.r) / 100, w = h * (0.6 + 0.28 * r), u = (s / f.extent) * k; m.setMatrixAt(i, q.makeRotationZ(r * 40).scale(new THREE.Vector3(w, w, h)).setPosition(p.x * u, -p.y * u, 0)); m.setColorAt(i, col.set(pal[Math.floor(r * pal.length) % pal.length])); }
    this.scene.add(m); return { mesh: m, x: ox, y: oy, k };
  }
  render(_gl: WebGL2RenderingContext | WebGLRenderingContext, o: CustomRenderMethodInput) {
    if (this.map.getZoom() < MIN_ZOOM) return; const P = new THREE.Matrix4().fromArray(o.defaultProjectionData.mainMatrix as unknown as number[]); this.r.resetState();
    const all = [...this.tiles.values()].filter((t): t is Exclude<typeof t, "loading"> => t !== "loading" && !!t.mesh); for (const t of all) t.mesh!.visible = false;
    for (const t of all) { const u = 1 / W / t.k; this.cam.projectionMatrix = P.clone().multiply(new THREE.Matrix4().makeTranslation((t.x + W / 2) / W, (W / 2 - t.y) / W, 0)).multiply(new THREE.Matrix4().makeScale(u, -u, u)); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert(); t.mesh!.visible = true; this.r.render(this.scene, this.cam); t.mesh!.visible = false; }
  }
}
