import type { Map as MapGL } from "maplibre-gl";
import * as THREE from "three";
import { toMercator } from "../geo/geometry";

export const WORLD = 2 * 20037508.342789244;
const shared = new WeakMap<MapGL, { r: THREE.WebGLRenderer; users: number }>();
/** Trees and flyovers draw into the city map's own picture, with one renderer between them. */
export function borrow(map: MapGL, gl: WebGL2RenderingContext): THREE.WebGLRenderer { let s = shared.get(map); if (!s) { const r = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); r.autoClear = false; shared.set(map, (s = { r, users: 0 })); } s.users++; return s.r; }
export function giveBack(map: MapGL) { const s = shared.get(map); if (s && --s.users <= 0) { s.r.dispose(); shared.delete(map); } }
/** The map tiles in view at the level the map itself has loaded, nearest first. */
export function inView(map: MapGL, most: number): { z: number; tiles: { x: number; y: number; far: number; key: string }[] } {
  const z = map.getZoom() < 15 ? 14 : 15, s = WORLD / 2 ** z, c = map.getCenter(), [mx, my] = toMercator(c.lng, c.lat), b = map.getBounds(), at = (lon: number, lat: number) => { const [x, y] = toMercator(lon, lat); return [Math.floor((x + WORLD / 2) / s), Math.floor((WORLD / 2 - y) / s)]; }, [x0, y0] = at(b.getWest(), b.getNorth()), [x1, y1] = at(b.getEast(), b.getSouth()), cx = (mx + WORLD / 2) / s - 0.5, cy = (WORLD / 2 - my) / s - 0.5, all: { x: number; y: number; far: number; key: string }[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) all.push({ x, y, far: Math.hypot(x - cx, y - cy), key: `${z}/${x}/${y}` }); return { z, tiles: all.sort((a, b) => a.far - b.far).slice(0, most) };
}
/** Takes metres east, north and up from a point of the city to the screen. `k` is how much the map's projection stretches there. */
export function project(cam: THREE.Camera, main: THREE.Matrix4, mx: number, my: number, k: number) { const u = 1 / WORLD / k; cam.projectionMatrix = main.clone().multiply(new THREE.Matrix4().makeTranslation((mx + WORLD / 2) / WORLD, (WORLD / 2 - my) / WORLD, 0)).multiply(new THREE.Matrix4().makeScale(u, -u, u)); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
