import type { VectorTileFeature } from "@mapbox/vector-tile";
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapGL } from "maplibre-gl";
import * as THREE from "three";
import { Frame } from "../geo/geometry";
import type { Deck, Pier } from "../geo/site";
import { deckOf, geometry, loadTile } from "../geo/tiles";
import type { Job, Solid } from "./decks.worker";
import { borrow, giveBack, inView, project } from "./on-map";
import { SCENE, type Theme } from "./palette";

const MIN_ZOOM = 14, MAX_TILES = 16;
type Tile = Awaited<ReturnType<typeof loadTile>>;
/** Flyovers and metro viaducts on the city map, drawn by the same code as in the 3D site. They run across tiles, so all in view are built together, in the background. */
export class CityDecks implements CustomLayerInterface {
  readonly id = "decks"; readonly type = "custom" as const; readonly renderingMode = "3d" as const;
  private map!: MapGL; private r!: THREE.WebGLRenderer; private cam = new THREE.Camera(); private scene = new THREE.Scene(); private tiles = new Map<string, Tile | "loading">(); private shown: { group: THREE.Group; at: Frame; key: string; has: Set<string> } | null = null; private job = 0; private worker = new Worker(new URL("./decks.worker.ts", import.meta.url), { type: "module" }); private making = ""; private gone = false; private last = 0; private retry: ReturnType<typeof setTimeout> | undefined; private mats = new Map<string, THREE.Material>();
  constructor(private theme: Theme) { const dark = theme === "dark", sun = new THREE.DirectionalLight(0xfff4e2, dark ? 1.7 : 2.3); sun.position.set(-0.5, -0.7, 1.1); this.scene.add(sun, new THREE.HemisphereLight(0xffffff, dark ? 0x4a5752 : 0x9aa39c, dark ? 1.2 : 1.9).translateZ(1)); }
  onAdd(map: MapGL, gl: WebGL2RenderingContext) { this.map = map; this.r = borrow(map, gl); map.on("move", this.soon); map.on("moveend", this.load); map.on("idle", this.load); this.load(); }
  onRemove() { this.gone = true; clearTimeout(this.retry); this.map.off("move", this.soon); this.map.off("moveend", this.load); this.map.off("idle", this.load); this.drop(); this.tiles.clear(); this.mats.forEach((m) => m.dispose()); this.worker.terminate(); giveBack(this.map); }
  ready() { return !this.making && [...this.tiles.values()].every((t) => t !== "loading"); }
  private drop() { if (!this.shown) return; this.scene.remove(this.shown.group); this.shown.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.shown = null; }
  private soon = () => { if (performance.now() - this.last > 250) this.load(); };
  private load = () => {
    this.last = performance.now(); if (this.gone || this.map.getZoom() < MIN_ZOOM || this.map.getLayoutProperty(this.id, "visibility") === "none") return; const { z, tiles } = inView(this.map, MAX_TILES), want = new Set(tiles.map((t) => t.key));
    for (const { x, y, key } of tiles) if (!this.tiles.has(key)) { this.tiles.set(key, "loading"); loadTile(x, y, undefined, z).then((t) => { if (!this.gone) { this.tiles.set(key, t); this.load(); } }).catch(() => { this.tiles.delete(key); if (!this.gone) { clearTimeout(this.retry); this.retry = setTimeout(this.load, 2500); } }); }
    if (tiles.some((t) => !this.tiles.has(t.key) || this.tiles.get(t.key) === "loading")) return; for (const k of this.tiles.keys()) if (!want.has(k)) this.tiles.delete(k);
    // nothing to do while every flyover in view is already there, or for tiles that have none
    const bare = (k: string) => { const t = this.tiles.get(k); return !t || t === "loading" || !t.layers.decks?.length; }; if (this.making || (this.shown?.key.startsWith(`${z}/`) && tiles.every((t) => this.shown!.has.has(t.key) || bare(t.key)))) return; this.make([...want].sort().join(" "), z);
  };
  private make(key: string, z: number) {
    this.making = key; const c = this.map.getCenter(), f = new Frame(c.lng, c.lat), decks: Deck[] = [], piers: Pier[] = [];
    for (const k of key.split(" ")) { const t = this.tiles.get(k), [, x, y] = k.split("/").map(Number); if (!t || t === "loading") continue; const each = (l: string, g: (q: VectorTileFeature) => void) => { const L = t.layers[l]; for (let i = 0; i < (L?.length ?? 0); i++) g(L.feature(i)); }; each("decks", (q) => { const d = deckOf(q.properties, geometry(q, f, x, y, z)[0]); if (d) decks.push(d); }); each("piers", (q) => piers.push({ at: geometry(q, f, x, y, z)[0][0], h: Number(q.properties.h) / 10, generated: q.properties.gen === 1, metro: q.properties.m === 1 })); }
    const id = ++this.job; this.worker.onerror = () => { this.making = ""; }; this.worker.onmessage = ({ data }: MessageEvent<{ id: number; out: Solid[] }>) => { if (!this.gone && data.id === id) this.show(data.out, f, key); }; this.worker.postMessage({ id, decks, piers } satisfies Job);
  }
  private show(out: Solid[], at: Frame, key: string) {
    const dark = this.theme === "dark", p = SCENE[this.theme], group = new THREE.Group(); group.rotation.x = Math.PI / 2; const plain = (color: THREE.ColorRepresentation, pull = 0) => new THREE.MeshLambertMaterial({ color, polygonOffset: pull !== 0, polygonOffsetFactor: pull, polygonOffsetUnits: pull });
    const paint = (n: string) => n === "shade" ? new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: dark ? 0.34 : 0.16, depthWrite: false }) : n === "concrete" ? plain(dark ? 0xa3b0a9 : p.deck) : n === "tar" ? plain(dark ? 0x66736d : 0x9ea6a3, -1) : plain(n === "marks" ? p.mark : n === "steel" ? p.steel : n, -1);
    for (const s of out) { let m = this.mats.get(s.name); if (!m) this.mats.set(s.name, (m = paint(s.name))); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(s.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(s.nor, 3)); g.setIndex(new THREE.BufferAttribute(s.idx, 1)); const o = new THREE.Mesh(g, m); o.name = s.name; o.frustumCulled = false; if (s.name === "shade") o.renderOrder = -1; group.add(o); }
    this.drop(); this.scene.add(group); this.shown = { group, at, key, has: new Set(key.split(" ")) }; this.making = ""; this.map.triggerRepaint(); this.load();
  }
  render(_gl: WebGL2RenderingContext | WebGLRenderingContext, o: CustomRenderMethodInput) { if (!this.shown || this.map.getZoom() < MIN_ZOOM) return; const f = this.shown.at, lines = this.shown.group.getObjectByName("marks"); if (lines) lines.visible = this.map.getZoom() > 16.6; /* thinner than a pixel from further up, where they only flicker */ project(this.cam, new THREE.Matrix4().fromArray(o.defaultProjectionData.mainMatrix as unknown as number[]), f.mx, f.my, f.k); this.r.resetState(); this.r.render(this.scene, this.cam); }
}
