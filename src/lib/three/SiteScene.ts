import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { cutSpan, Decks, joinDecks, placePosts, roadOnDeck } from "../geo/decks";
import { area, bbox, ccw, centroid, pointSeg, insidePoly, type P, type Ring } from "../geo/geometry";
import { FLAG, type Building, type SiteModel } from "../geo/site";
import { istInstant, sunPosition, sunVector } from "../geo/sun";
import { flyover } from "./flyover";
import { buildingsMesh, built, curve, crown, trunkShape, disc, flat, leafTexture, Mesher, relative, ribbon, skirt, type Ground } from "./geometry";
import { ANALYSES, ANALYSIS, columns, LAYERS, pick, plateLabel, PLATES, type AnalysisKey, type LayerKey, type Layout, type PlateKey } from "./layers";
import { FLAG_COLORS, GREEN_LIT, HEIGHT_RAMP, HEIGHT_STOPS, SCENE, SOURCE_COLORS, USE, type ColorMode, type Theme } from "./palette";
import { trafficSample, TrafficView, type TrafficInfo } from "./cars";
import { drawLamps, lightMap, placeLamps } from "./lamps";
import { roadsAt } from "../geo/hours";
import { drawProposal, type Proposal } from "./design";
import { DEPENDS, Plates, type PlateInfo, type Settings } from "./plates";

export type { LayerKey, PlateInfo, PlateKey };
export type Extra = "shadows" | "sunpath" | "contours" | "open" | "lost" | "windows" | "lamps";
export interface Label { key: string; text: string; sub?: string; kind: "layer" | "under" | "station" | "place"; x: number; y: number; visible: boolean }
export interface Events { pick?: (b: Building | null) => void; labels?: (l: Label[]) => void; walk?: (on: boolean) => void; ground?: (p: P | null, click: boolean) => void; heading?: (deg: number) => void; plate?: (k: PlateKey) => void; info?: (k: AnalysisKey, i: PlateInfo) => void; traffic?: (i: TrafficInfo | null, error?: string) => void; /** The first finished picture is on screen. */ shown?: () => void }

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const EYE = 1.65, BODY = 0.35, FOV = 38, FLAT = 13; // the exploded view uses a long lens, so every plate is drawn at the same angle and size

export class SiteScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly groups = Object.fromEntries(PLATES.map((k) => [k, new THREE.Group()])) as Record<PlateKey, THREE.Group>;
  readonly ground: Ground;
  private controls: OrbitControls;
  private sun = new THREE.DirectionalLight(0xffffff, 3);
  private sky = new THREE.HemisphereLight(0xffffff, 0x99a090, 1.2);
  private extras: Partial<Record<Extra, THREE.Object3D>> = {};
  private b!: ReturnType<typeof buildingsMesh>;
  private bMesh!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private design = new THREE.Group();
  private hover = new THREE.Group();
  private rings: THREE.Object3D[] = [];
  private uniforms = { uNight: { value: 0 }, uWindows: { value: 1 } };
  /** Street light on the ground, seen from above, and how strongly it shows. */
  private street = { uGlow: { value: null as THREE.Texture | null }, uGlowR: { value: 1 }, uLamps: { value: 0 } }; private lamps = new THREE.Group(); private wantLamps = true; private halo!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private grid = new Map<string, number[]>();
  private raf = 0; private dirty = true; private last = 0; private alive = true;
  private explode = { now: 0, from: 0, to: 0, t0: 0, ms: 1 };
  private tracks: { k: PlateKey; p0: THREE.Vector3; p1: THREE.Vector3; s0: number; s1: number; delay: number }[] | null = null;
  private plates!: Plates; private on = pick([]); private opt: Settings = { day: "2026-01-01", minutes: 600, rain: 60, sewers: false, hour: "6 pm" }; private built = new Map<AnalysisKey, string>(); private busy = new Set<string>(); private focused: PlateKey | null = null; private spreadOut = false; private layout: Layout = "tower"; private spacing = 1; private wantPath = false;
  private fly: { t0: number; ms: number; p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Vector3; q1: THREE.Vector3; f0: number; f1: number; /** Runs on arrival. */ done?: () => void; /** The way down to the street and back up: the mouse waits for it, or the camera could be left at ground level. */ firm?: boolean } | null = null;
  private walk: { yaw: number; pitch: number; keys: Set<string>; bob: number } | null = null;
  private slow = 0; private ratio: number; private ro: ResizeObserver; private down: [number, number] | null = null;
  private sunDir = new THREE.Vector3(0.4, 0.8, 0.3); private visible: Record<LayerKey, boolean>; private selected = -1; private mode: ColorMode = "plain";
  private abort = new AbortController();
  picking = true;
  stats = { fps: 0, calls: 0, triangles: 0 };

  constructor(private el: HTMLElement, readonly site: SiteModel, private theme: Theme, private ev: Events = {}) {
    this.ground = relative(site);
    this.visible = Object.fromEntries(LAYERS.map((k) => [k, true])) as Record<LayerKey, boolean>;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.ratio = Math.min(devicePixelRatio, 2);
    this.renderer.setPixelRatio(this.ratio); this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.toneMappingExposure = 1;
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; // asking for the compile log makes the browser stop and wait for the graphics card
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.shadowMap.autoUpdate = false;
    el.appendChild(this.renderer.domElement); Object.assign(this.renderer.domElement.style, { display: "block", touchAction: "none" });
    const R = site.radius; this.camera = new THREE.PerspectiveCamera(38, 1, 1, R * 14);
    this.camera.position.set(R * 1.15, R * 1.25, R * 1.75);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.09, minDistance: 14, maxDistance: R * 7, maxPolarAngle: 1.52, zoomToCursor: true, zoomSpeed: 2.2 });
    this.controls.addEventListener("change", () => this.touch());
    this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(4096, 4096); s.bias = -0.0004; s.normalBias = 0.35; s.radius = 2.5;
    const c = s.camera; c.left = c.bottom = -R * 1.05; c.right = c.top = R * 1.05; c.near = 10; c.far = R * 5;
    this.dome.scale.setScalar(site.radius * 8); this.dome.renderOrder = -10; this.dome.visible = false; this.dome.frustumCulled = false; this.scene.add(this.dome, this.sun, this.sun.target, this.sky, this.design, this.hover, ...PLATES.map((k) => this.groups[k]));
    this.build(); this.setTheme(theme); this.bind();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize(); this.camera.position.copy(this.fit(this.home, 0)[0]);
    // Every material, used now or later, is compiled by the graphics driver in the background. Nothing is drawn until it is done, so nothing ever waits for it.
    this.scene.fog = this.fog; this.spare.add(...trafficSample(this.uniforms.uNight), ...this.plates.samples()); this.scene.add(this.spare); void this.compile(this.scene).then(() => { this.scene.remove(this.spare); if (this.alive) { this.warm = true; this.touch(); } }); this.raf = requestAnimationFrame(this.tick);
  }
  /** Kept, but never drawn: as long as these exist, what was compiled for them stays ready. */
  private spare = new THREE.Group(); private warm = false; private told = false;
  /** Always there, and far away unless someone is walking: adding or removing fog would mean compiling every material again. */
  private pit = { uPit: { value: Array.from({ length: 12 }, () => new THREE.Vector3(0, 0, 1e9)) }, uPitOn: { value: 0 } };
  private fog = new THREE.Fog(0xffffff, 1e6, 2e6);
  private compile(o: THREE.Object3D) { return this.renderer.compileAsync(o, this.camera, this.scene).then(() => {}, () => {}); }

  // ---------------------------------------------------------------- build
  private mat(o: THREE.MeshStandardMaterialParameters) { return new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...o }); }
  /** Fine grain so ground and tarmac hold up at eye level. Fades out with distance. */
  private grain(m: THREE.MeshStandardMaterial, scale: number, amount: number, lit = 2.3) {
    m.customProgramCacheKey = () => `grain ${scale} ${amount} ${lit}`; m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.pit, this.street);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec2 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vL=position.xz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vW; varying vec2 vL; uniform sampler2D uGlow; uniform float uGlowR; uniform float uLamps; uniform vec3 uPit[12]; uniform float uPitOn; float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\nif(uPitOn>.5){ bool hole=true; for(int i=0;i<12;i++) if(dot(uPit[i].xy,vec2(vW.x,-vW.z))>uPit[i].z) hole=false; if(hole) discard; }\n{vec2 q=vW.xz*${scale.toFixed(2)}; float fd=1.-smoothstep(.3,1.2,fwidth(q.x)+fwidth(q.y)); float n=gn(q)*.5+gn(q*2.7)*.3+gh(floor(q*9.))*.2*(1.-smoothstep(.02,.1,fwidth(q.x))); diffuseColor.rgb*=1.+(n-.5)*${amount.toFixed(2)}*fd+(gn(vW.xz*.045)-.5)*.1;}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n{ float g=texture2D(uGlow,vec2(vL.x+uGlowR,uGlowR-vL.y)/(2.*uGlowR)).r; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.46)*g*uLamps*${lit.toFixed(1)}; }`);
    }; return m;
  }
  private add(k: LayerKey, g: THREE.BufferGeometry, m: THREE.Material, o: { cast?: boolean; receive?: boolean; tag?: string; order?: number } = {}) {
    const x = new THREE.Mesh(g, m); x.castShadow = !!o.cast; x.receiveShadow = o.receive !== false; x.userData.tag = o.tag; if (o.order) x.renderOrder = o.order; this.groups[k].add(x); return x;
  }
  private build() {
    const { site: s, ground: g } = this, R = s.radius;
    const clip = (line: P[], wide = 0): P[][] => { // cut lines at the edge of the site so the model has a clean rim. Ends are round, so a wide one stops earlier.
      const E = R - wide / 2;
      const out: P[][] = []; let cur: P[] = [];
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i], b = line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], A = dx * dx + dy * dy; if (!A) continue;
        const B = 2 * (a[0] * dx + a[1] * dy), C = a[0] ** 2 + a[1] ** 2 - E * E, D = B * B - 4 * A * C; if (D <= 0) { if (cur.length > 1) out.push(cur); cur = []; continue; }
        const t0 = Math.max(0, (-B - Math.sqrt(D)) / 2 / A), t1 = Math.min(1, (-B + Math.sqrt(D)) / 2 / A); if (t0 >= t1) { if (cur.length > 1) out.push(cur); cur = []; continue; }
        const at = (t: number): P => [a[0] + dx * t, a[1] + dy * t]; if (!cur.length || t0 > 0) { if (cur.length > 1) out.push(cur); cur = [at(t0)]; } cur.push(at(t1)); if (t1 < 1) { out.push(cur); cur = []; }
      }
      if (cur.length > 1) out.push(cur); return out;
    };
    // land and green
    let low = Infinity; for (let a = 0; a < 64; a++) low = Math.min(low, g([Math.cos(a / 10.186) * R, Math.sin(a / 10.186) * R]));
    this.add("land", disc(R, g), this.grain(this.mat({}), 1.4, 0.3), { tag: "land" }); this.add("land", skirt(R, g, low - R * 0.045), this.mat({ side: THREE.DoubleSide }), { tag: "cut", receive: false });
    this.add("green", disc(R, g, { lift: 0.06 }), this.grain(this.mat({ transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 2.6, 0.42), { tag: "green", order: 1 });
    // water sits level at its own lowest bank
    const w = new Mesher();
    for (const p of s.ground) if (p.k === "water") { const c = this.clipRing(p.rings[0]); if (c.length < 3) continue; const y = c.reduce((m, q) => Math.min(m, g(q)), Infinity); flat(w, [c], (q) => Math.max(y + 0.2, g(q) + 0.12)); }
    if (w.count) this.add("water", w.build(), this.mat({ roughness: 0.16, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { tag: "water" });
    const d = new Mesher(); for (const l of s.drains) for (const c of clip(l.line, l.k === "primary" ? 5 : 2.6)) ribbon(d, c, l.k === "primary" ? 5 : 2.6, (p) => g(p) + 0.34); if (d.count) this.add("water", d.build(), this.mat({ color: 0x2b7f97, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), { tag: "drains" });
    // roads, wider classes on top so junctions read cleanly
    const kinds: Record<string, [Mesher, number]> = { path: [new Mesher(), 0.14], road: [new Mesher(), 0.18], major: [new Mesher(), 0.22], rail: [new Mesher(), 0.24] }, marks = new Mesher();
    // A road that is a bridge, or climbs to one, is drawn as a deck. Here it would lie on the ground below itself. What has no deck, like a culvert, stays.
    const high = roadOnDeck(s.decks), grounded = (line: P[]): P[][] => { const out: P[][] = []; let cur: P[] = []; for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; const n = Math.ceil(L / 8), at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (let k = 0; k < n; k++) { if (high(at((k + 0.5) / n), d)) { if (cur.length > 1) out.push(cur); cur = []; } else { if (!cur.length) cur.push(at(k / n)); if (k === n - 1) cur.push(b); else if (high(at((k + 1.5) / n), d)) cur.push(at((k + 1) / n)); } } } if (cur.length > 1) out.push(cur); return out; }, decked = s.decks.some((d) => d.k === "road");
    for (const r of s.roads) {
      if (r.tunnel) continue;
      const k = r.c === "standard_gauge" ? "rail" : ["motorway", "trunk", "primary", "secondary"].includes(r.c) ? "major" : ["footway", "path", "steps", "track", "cycleway", "pedestrian", "bridleway"].includes(r.c) ? "path" : "road";
      for (const c of (decked && (k === "major" || k === "road") ? grounded(r.line).map(curve) : [r.line]).flatMap((l) => clip(l, r.w))) { ribbon(kinds[k][0], c, r.w, (p) => g(p) + kinds[k][1]); if (k === "major") this.dashes(marks, c, (p) => g(p) + 0.27, r.w); }
    }
    Object.entries(kinds).forEach(([k, [m]], i) => { if (m.count) this.add("roads", m.build(), this.grain(this.mat({ polygonOffset: true, polygonOffsetFactor: -2 - i, polygonOffsetUnits: -2 - i }), 3.2, 0.26), { tag: k, order: 2 + i }); });
    if (marks.count) this.add("roads", marks.build(), this.mat({ polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }), { tag: "mark", order: 7 });
    // elevated metro and flyovers
    const decks = new Decks(joinDecks(s.decks).flatMap((x) => cutSpan(x, R - 0.4))), fly = flyover(decks, placePosts(s.piers.filter((p) => Math.hypot(...p.at) < R - 4), decks), g);
    if (fly.concrete.count) this.add("transit", built(fly.concrete), this.grain(this.mat({}), 1.1, 0.12, 0.9), { cast: true, tag: "deck" });
    if (fly.tar.count) this.add("transit", built(fly.tar), this.grain(this.mat({}), 3.2, 0.26), { tag: "tar" });
    if (fly.bed.count) this.add("transit", built(fly.bed), this.grain(this.mat({}), 2.4, 0.3, 0.9), { tag: "bed" });
    if (fly.marks.count) this.add("transit", built(fly.marks), this.mat({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { tag: "mark" });
    if (fly.rails.count) this.add("transit", built(fly.rails), this.mat({ roughness: 0.5 }), { tag: "steel" });
    for (const [c, m] of fly.stripes) if (m.count) this.add("transit", built(m), this.mat({ color: c, roughness: 0.6 }));
    // buildings
    this.b = buildingsMesh(s.buildings, g, R); const bm = this.mat({ vertexColors: true, roughness: 0.85 }); this.facade(bm); this.bMesh = this.add("buildings", this.b.geometry, bm, { cast: true, tag: "building" }) as typeof this.bMesh;
    s.buildings.forEach((x, i) => { const q = bbox(x.rings[0]); for (let a = Math.floor(q[0] / 12); a <= Math.floor(q[2] / 12); a++) for (let c = Math.floor(q[1] / 12); c <= Math.floor(q[3] / 12); c++) { const k = `${a},${c}`, l = this.grid.get(k); if (l) l.push(i); else this.grid.set(k, [i]); } });
    this.buildTrees();
    const lit = placeLamps(s, fly.lamps, (p) => !!this.grid.get(`${Math.floor(p[0] / 12)},${Math.floor(p[1] / 12)}`)?.some((i) => insidePoly(p, s.buildings[i].rings))).filter((l) => !decks.near(l.at, 13).some((h) => h.d < h.w / 2 + 1.2 && h.z > (l.up ?? 0) + 1.5 && h.z - 2.2 < (l.up ?? 0) + l.h))/* no lamp goes up through the deck above it */; this.street.uGlow.value = lightMap(s, lit); this.street.uGlowR.value = R; this.lamps = drawLamps(lit, g, this.uniforms.uNight); this.lamps.visible = false; this.scene.add(this.lamps);
    // a soft light behind the disk, so a dark model stands off a dark page. A little grain keeps it from breaking into rings.
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 7, R * 7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 } }, vertexShader: "varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 q; uniform vec3 uC; uniform float uA; void main(){ float d=length(q), n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(uC,max(0.,uA*pow(max(0.,1.-d),2.2)+(n-.5)*.02*step(d,1.))); }" })); this.halo.position.y = low - R * 0.07; this.halo.renderOrder = -5; this.scene.add(this.halo);
    // exploded-view rims and guide lines
    const rim = (y: number) => { const pts = Array.from({ length: 129 }, (_, i) => new THREE.Vector3(Math.cos(i / 20.372) * R, y, Math.sin(i / 20.372) * R)); return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ transparent: true, opacity: 0 })); };
    this.plates = new Plates(s, g, this.b, () => this.makeExtra("sunpath"), () => this.cars());
    for (const k of ANALYSES) { const q = this.groups[k]; q.visible = false; q.scale.setScalar(0.001); const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 128 }, (_, i) => { const a = (i / 128) * 2 * Math.PI, p: P = [Math.cos(a) * R, Math.sin(a) * R]; return new THREE.Vector3(p[0], g(p), -p[1]); })), new THREE.LineBasicMaterial({ transparent: true, opacity: 0 })); l.userData.rim = true; q.add(l); this.rings.push(l); }
    LAYERS.forEach((k, i) => { if (!i) return; const l = rim(0), p = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); p.position.y = -1; l.userData.rim = p.userData.plate = true; this.groups[k].add(l, p); this.rings.push(l, p); });
    const guide = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([0, 1, 2, 3].flatMap((i) => { const a = Math.PI / 4 + (i * Math.PI) / 2; return [new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R), new THREE.Vector3(Math.cos(a) * R, 1, Math.sin(a) * R)]; })), new THREE.LineDashedMaterial({ transparent: true, opacity: 0, dashSize: 0.012, gapSize: 0.012 })); guide.computeLineDistances(); guide.name = "guide"; this.scene.add(guide);
  }
  private dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: new THREE.Vector3() }, uDay: { value: 1 } },
    vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec3 d; uniform vec3 uSun; uniform float uDay; void main(){ vec3 v=normalize(d); float h=max(v.y,0.), s=max(dot(v,uSun),0.), low=1.-smoothstep(.0,.35,uSun.y);
      vec3 top=mix(vec3(.018,.03,.068),vec3(.16,.36,.68),uDay), hor=mix(vec3(.15,.135,.14),vec3(.7,.82,.9),uDay); hor=mix(hor,vec3(.95,.55,.3),low*uDay*pow(s,3.)*.8);
      vec3 c=mix(hor,top,pow(h,.55)); c+=vec3(1.,.8,.5)*(pow(s,420.)*1.4+pow(s,12.)*.12)*uDay; gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  private clipRing(r: Ring): Ring { // Sutherland-Hodgman against a 64-gon rim
    let out = r; const N = 64, R = this.site.radius * 0.9995;
    for (let i = 0; i < N && out.length; i++) { const a = ((i + 0.5) / N) * 2 * Math.PI, nx = Math.cos(a), ny = Math.sin(a), lim = R * Math.cos(Math.PI / N), sd = (p: P) => lim - p[0] * nx - p[1] * ny, next: Ring = []; out.forEach((p, k) => { const q = out[(k + 1) % out.length], s = sd(p), t = sd(q); if (s >= 0) next.push(p); if (s >= 0 !== t >= 0) { const u = s / (s - t); next.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); } }); out = next; }
    return out;
  }
  /** Lane lines, three metres on and six off. They follow the road round its bends and stop short of both ends, where other roads meet it. */
  private dashes(m: Mesher, line: P[], y: Ground, w: number) {
    const at = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = at[at.length - 1], lanes = Math.max(2, Math.round((w - 1) / 3.3)); let i = 0;
    const put = (d: number): [P, P] => { while (i + 2 < line.length && at[i + 1] < d) i++; while (i && at[i] > d) i--; const a = line[i], b = line[i + 1], l = at[i + 1] - at[i] || 1, t = (d - at[i]) / l; return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]]; };
    for (let d = Math.min(7, L * 0.2); d + 3 < L - Math.min(7, L * 0.2); d += 9) { const u = put(d), v = put(d + 3); for (let k = 1; k < lanes; k++) { const o = (k / lanes - 0.5) * (w - 0.8), q = ([p, n]: [P, P]): P => [p[0] + n[0] * o, p[1] + n[1] * o]; ribbon(m, [q(u), q(v)], 0.15, y, false, 10); } }
  }
  private leaves() {
    const leaf = this.mat({ vertexColors: true, roughness: 1, map: leafTexture(), alphaTest: 0.42, side: THREE.DoubleSide });
    // light both faces of a leaf card the same way, or half of every crown turns black
    leaf.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0")); }; return leaf;
  }
  private buildTrees() {
    // Satellites often see one wide crown as several trees. Where crowns lie inside each other only the tallest is drawn; the count stays as it was measured.
    const t = this.site.trees, bins: number[][] = [[], [], []], near = new Map<string, number[]>(), cell = (p: P, a = 0, b = 0) => `${Math.floor(p[0] / 8) + a},${Math.floor(p[1] / 8) + b}`;
    for (const i of t.map((_, i) => i).sort((a, b) => t[b].h - t[a].h)) { const p = t[i].at; let inside = false; for (let a = -1; a <= 1 && !inside; a++) for (let b = -1; b <= 1 && !inside; b++) inside = !!near.get(cell(p, a, b))?.some((j) => Math.hypot(t[j].at[0] - p[0], t[j].at[1] - p[1]) < Math.min(8, t[j].h * 0.34)); if (inside) continue; const k = cell(p), l = near.get(k); if (l) l.push(i); else near.set(k, [i]); bins[Math.floor(t[i].r * 2.999)].push(i); }
    const stems = bins.flat(), trunk = new THREE.InstancedMesh(trunkShape(), this.mat({}), stems.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); trunk.userData.tag = "trunk"; trunk.userData.ids = stems;
    const leaf = (this.leaf = this.leaves());
    const width = (h: number, r: number) => h * (0.62 + 0.28 * r);
    bins.forEach((ids, v) => {
      if (!ids.length) return; const c = new THREE.InstancedMesh(crown(v + 1), leaf, ids.length); c.userData.tag = "crown"; c.userData.ids = ids; c.castShadow = true;
      ids.forEach((i, k) => { const x = t[i], y = this.ground(x.at), w = width(x.h, x.r); c.setMatrixAt(k, m.compose(new THREE.Vector3(x.at[0], y + x.h * 0.04, -x.at[1]), q.setFromAxisAngle(up, x.r * 40), new THREE.Vector3(w, x.h, w))); });
      c.computeBoundingSphere(); this.groups.trees.add(c);
    });
    stems.forEach((i, k) => { const x = t[i]; trunk.setMatrixAt(k, m.compose(new THREE.Vector3(x.at[0], this.ground(x.at) + x.h * 0.22, -x.at[1]), q.setFromAxisAngle(up, x.r * 40), new THREE.Vector3(0.026 * x.h, x.h * 0.46, 0.026 * x.h))); });
    if (stems.length) { trunk.castShadow = true; trunk.computeBoundingSphere(); this.groups.trees.add(trunk); }
  }
  /** Generic storey lines and windows. Footprint and height are data; the facade is illustration. */
  private facade(m: THREE.MeshStandardMaterial) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms, this.street);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aWall; attribute float aSeed; attribute float aTall; varying vec2 vWall; varying float vSeed; varying float vTall; varying vec2 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall=aWall; vSeed=aSeed; vTall=aTall; vL=position.xz+normal.xz*2.5;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec2 vWall; varying float vSeed; varying float vTall; uniform float uNight; uniform float uWindows; varying vec2 vL; uniform sampler2D uGlow; uniform float uGlowR; uniform float uLamps; float gGlass; float gLit;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
gGlass=0.; gLit=0.;
if(vWall.x>=0.){
  float fl=vTall/max(1.,floor(vTall/3.2+.35)), bay=2.1+floor(vSeed*4.)*.45; vec2 c=vec2(vWall.x/bay,vWall.y/fl), id=floor(c), f=fract(c), w=fwidth(c);
  float fade=uWindows*(1.-smoothstep(.22,.6,max(w.x,w.y)));
  float wx=.17+.1*fract(vSeed*7.), hi=.82; vec2 e=w*.75+.004;
  float win=smoothstep(wx-e.x,wx+e.x,f.x)*(1.-smoothstep(1.-wx-e.x,1.-wx+e.x,f.x))*smoothstep(.3-e.y,.3+e.y,f.y)*(1.-smoothstep(hi-e.y,hi+e.y,f.y));
  win*=step(.6,vWall.y)*step(h21(id+vSeed*91.),.9);
  float slab=1.-smoothstep(.035,.035+e.y*2.,f.y);
  float shop=step(.45,fract(vSeed*13.))*step(vWall.y,fl)*step(6.,vTall); win=mix(win,smoothstep(.06-e.x,.06+e.x,f.x)*(1.-smoothstep(.94-e.x,.94+e.x,f.x))*step(.02,f.y)*(1.-smoothstep(.72-e.y,.72+e.y,f.y)),shop);
  diffuseColor.rgb*=mix(1.,.86,slab*fade); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.18,.2)+.08*h21(id),win*fade*.82);
  diffuseColor.rgb*=mix(.74,1.,smoothstep(-.2,4.5,vWall.y));
  gGlass=win*fade; gLit=step(.58,h21(id*1.7+vSeed*37.))*win*max(fade,.12*uWindows);
} else { diffuseColor.rgb*=.93; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.2,gGlass);")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.72,.38)*gLit*uNight*1.15; if(vWall.x>=0.){ float g=texture2D(uGlow,vec2(vL.x+uGlowR,uGlowR-vL.y)/(2.*uGlowR)).r; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.76,.46)*g*uLamps*1.7*exp(-max(vWall.y-3.,0.)/5.); }");
    };
  }

  // ---------------------------------------------------------------- appearance
  setTheme(t: Theme) {
    this.theme = t; const c = SCENE[t], rnd = (i: number) => Math.abs(Math.sin(i * 127.1) * 43758.5) % 1;
    const tags: Record<string, number> = { cut: c.cut, road: c.road, major: c.major, path: c.path, rail: c.rail, mark: c.mark, water: c.water, deck: c.deck, tar: c.tar, bed: c.bed, steel: c.steel, trunk: c.trunk };
    this.scene.traverse((o) => {
      const tag = o.userData.tag as string | undefined, mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      if (tag && tag in tags) mesh.material.color.set(tags[tag]); if (tag === "land") mesh.material.color.set(c.land); if (tag === "green") this.paintGreen(mesh.material);
      if (tag === "crown") { const im = o as THREE.InstancedMesh, q = new THREE.Color(); (o.userData.ids as number[]).forEach((i, k) => im.setColorAt(k, q.set(c.crown[Math.floor(rnd(i) * c.crown.length)]).offsetHSL(0, 0, (rnd(i + 9) - 0.5) * 0.06))); im.instanceColor!.needsUpdate = true; }
      if (o.userData.rim) (mesh.material as unknown as THREE.LineBasicMaterial).color.set(c.line); if (o.userData.plate) mesh.material.color.set(c.plate);
    });
    ((this.scene.getObjectByName("guide") as THREE.LineSegments).material as THREE.LineDashedMaterial).color.set(c.line);
    this.colorBuildings(this.mode); this.light(); this.fill(); this.touch();
  }
  private paintGreen(m: THREE.MeshStandardMaterial) {
    const N = 2048, R = this.site.radius, cv = document.createElement("canvas"); cv.width = cv.height = N; const x = cv.getContext("2d")!, at = (p: P) => [((p[0] + R) / R / 2) * N, (1 - (p[1] + R) / R / 2) * N] as const;
    const order = ["industrial", "military", "campus", "medical", "farm", "scrub", "grass", "wetland", "cemetery", "sport", "park", "wood", "apron"];
    for (const k of order) for (const p of this.site.ground) if (p.k === k) { x.fillStyle = GREEN_LIT[this.theme][k]; x.beginPath(); for (const r of p.rings) { r.forEach((q, i) => (i ? x.lineTo(...at(q)) : x.moveTo(...at(q)))); x.closePath(); } x.fill("evenodd"); }
    m.map?.dispose(); m.map = new THREE.CanvasTexture(cv); m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 8; m.needsUpdate = true;
  }
  colorBuildings(mode: ColorMode) {
    this.mode = mode; const a = this.b.geometry.getAttribute("color") as THREE.BufferAttribute, arr = a.array as Uint8Array, c = new THREE.Color(), ramp = HEIGHT_RAMP.map((h) => new THREE.Color(h)), pal = SCENE[this.theme].building;
    this.site.buildings.forEach((b, i) => {
      if (i === this.selected) c.set("#e0457b");
      else if (mode === "plain") c.set(pal[Math.floor((Math.abs(Math.sin(b.id * 78.233) * 43758.5) % 1) * pal.length)]);
      else if (mode === "height") { let k = HEIGHT_STOPS.findIndex((s) => b.h < s); if (k < 0) c.copy(ramp[ramp.length - 1]); else if (k === 0) c.copy(ramp[0]); else { k--; c.lerpColors(ramp[k], ramp[k + 1], (b.h - HEIGHT_STOPS[k]) / (HEIGHT_STOPS[k + 1] - HEIGHT_STOPS[k])); } }
      else if (mode === "use") c.set((USE[b.use] ?? USE.unknown).color); else if (mode === "source") c.set(SOURCE_COLORS[b.hs]);
      else c.set(b.e & FLAG.lake ? FLAG_COLORS.lake : b.e & FLAG.overDrain ? FLAG_COLORS.overDrain : b.e & FLAG.drainBuffer ? FLAG_COLORS.drainBuffer : b.e & FLAG.lostLake ? FLAG_COLORS.lostLake : FLAG_COLORS.none);
      const [r, g, bl] = [c.r * 255, c.g * 255, c.b * 255]; for (let v = this.b.verts[i]; v < this.b.verts[i + 1]; v++) { arr[v * 3] = r; arr[v * 3 + 1] = g; arr[v * 3 + 2] = bl; }
    });
    a.needsUpdate = true; this.touch();
  }
  select(id: number | null) { this.selected = id == null ? -1 : this.site.buildings.findIndex((b) => b.id === id); this.colorBuildings(this.mode); }
  setLayer(k: LayerKey, on: boolean) { if (this.visible[k] === on) return; this.visible[k] = on; this.reveal(); this.light(); if (this.explode.to) this.arrange(700); this.reshadow(); }
  setExtra(k: Extra, on: boolean) {
    if (k === "shadows") { this.sun.castShadow = on; this.reshadow(); this.light(); return; }
    if (k === "lamps") { this.wantLamps = on; this.light(); return; }
    if (k === "windows") { this.uniforms.uWindows.value = on ? 1 : 0; this.touch(); return; }
    if (k === "sunpath") { this.wantPath = on; on = on && !this.explode.to; }
    if (on && !this.extras[k]) { const o = this.makeExtra(k); this.extras[k] = o; (k === "sunpath" ? this.scene : this.groups[k === "lost" ? "water" : "land"]).add(o); }
    if (this.extras[k]) this.extras[k]!.visible = on; this.touch();
  }
  private makeExtra(k: Extra): THREE.Object3D {
    const g = new THREE.Group(), { site: s, ground } = this;
    if (k === "contours") { const p: THREE.Vector3[] = [], q: THREE.Vector3[] = []; for (const c of s.contours) for (let i = 0; i + 1 < c.line.length; i++) { const a = c.line[i], b = c.line[i + 1]; if (Math.hypot(...a) > s.radius || Math.hypot(...b) > s.radius) continue; (c.e % 20 ? p : q).push(new THREE.Vector3(a[0], ground(a) + 0.5, -a[1]), new THREE.Vector3(b[0], ground(b) + 0.5, -b[1])); } for (const [v, o] of [[p, 0.45], [q, 0.9]] as const) g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([...v]), new THREE.LineBasicMaterial({ color: 0xb5713a, transparent: true, opacity: o }))); }
    if (k === "open" || k === "lost") { const m = new Mesher(); for (const x of k === "open" ? s.open : s.lostLakes) { const r = this.clipRing(x.rings[0]); if (r.length > 2 && area(r) > 4) flat(m, [r, ...(k === "open" ? x.rings.slice(1) : [])], (p) => ground(p) + (k === "open" ? 0.42 : 0.38)); } if (m.count) g.add(new THREE.Mesh(m.build(), new THREE.MeshBasicMaterial({ color: k === "open" ? 0x1fae74 : 0x7e57c2, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }))); }
    if (k === "sunpath") { const R = s.radius * 1.12, [lon, lat] = [s.frame.lon, s.frame.lat], y = new Date().getFullYear(); for (const [d, c] of [["06-21", 0xe2574c], ["03-20", 0xe8b04b], ["12-21", 0x3f8fd2]] as const) { const pts: THREE.Vector3[] = [], dots: THREE.Vector3[] = []; for (let m = 300; m <= 1140; m += 6) { const p = sunPosition(istInstant(`${y}-${d}`, m), lat, lon); if (p.altitude < 0) continue; const v = new THREE.Vector3(...sunVector(p)).multiplyScalar(R); pts.push(v); if (m % 60 === 0) dots.push(v); } g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c })), new THREE.Points(new THREE.BufferGeometry().setFromPoints(dots), new THREE.PointsMaterial({ color: c, size: 7, sizeAttenuation: false }))); } const ball = new THREE.Mesh(new THREE.SphereGeometry(s.radius * 0.035, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffc94d, toneMapped: false })); ball.name = "ball"; ball.position.copy(this.sunDir).multiplyScalar(R); const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), ball.position.clone()]), new THREE.LineBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.6 })); ray.name = "ray"; g.add(ball, ray); }
    return g;
  }
  /** Returns the sun's altitude in degrees so the interface can say when it is below the horizon. */
  setTime(day: string, minutes: number) {
    const p = sunPosition(istInstant(day, minutes), this.site.frame.lat, this.site.frame.lon); this.sunDir.set(...sunVector(p));
    const g = this.extras.sunpath; if (g) { const b = g.getObjectByName("ball")!, r = g.getObjectByName("ray") as THREE.Line; b.position.copy(this.sunDir).multiplyScalar(this.site.radius * 1.12); r.geometry.setFromPoints([new THREE.Vector3(), b.position]); b.visible = r.visible = p.altitude > 0; }
    this.hour = roadsAt(day, minutes); this.jam?.setHour(this.hour); this.light(); this.reshadow(); return (p.altitude * 180) / Math.PI;
  }
  private light() {
    const S = THREE.MathUtils.smoothstep, up = this.sunDir.y, day = S(up, -0.06, 0.22), R = this.site.radius, dark = this.theme === "dark", c = SCENE[this.theme], walk = !!this.walk, night = 1 - S(up, -0.08, 0.1);
    // One light does two jobs: the sun by day, and a high, cool moon once the sun is well down. They change over while both are dark, so nothing jumps.
    const moon = S(-up, 0.02, 0.16), byDay = up > -0.02; if (byDay) this.sun.position.copy(this.sunDir).setY(Math.max(0.06, up)); else this.sun.position.set(-0.5, 0.82, -0.36); this.sun.position.normalize().multiplyScalar(R * 2.4);
    if (byDay) this.sun.color.setHSL(0.09, 0.75 - 0.6 * day, 0.62 + 0.36 * day); else this.sun.color.set(0xb9cdf0); this.sun.intensity = byDay ? (dark ? 3 : 3.4) * S(up, -0.02, 0.16) : 1.35 * moon;
    this.sky.intensity = (walk ? 1.45 : 1.15) + (dark ? 0.75 : 0.5) * day - (dark || walk ? 0 : 0.2) * day + 0.75 * (1 - Math.max(S(up, -0.02, 0.16), moon)); // twilight carries the minutes between sun and moon
    this.sky.color.setHSL(0.58, 0.32, 0.52 + 0.41 * day); this.sky.groundColor.set(dark ? 0x33433c : 0xa7a798).lerp(new THREE.Color(0x39424c), night * 0.8); this.uniforms.uNight.value = night;
    const on = this.wantLamps && night > 0.02; this.street.uLamps.value = on ? night : 0; this.lamps.visible = on && this.explode.to === 0 && !this.apart && this.visible.roads;
    for (const o of this.groups.land.children) if (o.userData.tag === "cut") (o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.emissive.set(c.cut).multiplyScalar(0.3 * Math.max(night, dark ? 0.5 : 0)); // the side of the disk faces away from every light
    this.dome.visible = walk; for (const n of this.notes) n.visible = !walk; this.jam?.showFlow(!walk && !this.explode.to && this.drive.flow); const u = (this.dome.material as THREE.ShaderMaterial).uniforms; u.uSun.value.copy(this.sunDir); u.uDay.value = day;
    const bg = walk ? new THREE.Color().lerpColors(new THREE.Color(0.055, 0.07, 0.11), new THREE.Color(0.7, 0.82, 0.9), day) : new THREE.Color(c.bg).lerp(new THREE.Color(c.night), night); this.scene.background = bg; this.fog.color.copy(bg); this.fog.near = walk ? R * 0.3 : 1e6; this.fog.far = walk ? R * 2.2 : 2e6;
    this.halo.visible = !walk && this.explode.to === 0 && (dark || night > 0.1); this.halo.material.uniforms.uC.value.set(dark ? 0x4f7f70 : 0x7f9bb0).lerp(new THREE.Color(0x6f8fb4), night); this.halo.material.uniforms.uA.value = 0.34 * Math.max(dark ? 0.8 : 0, night); this.touch();
  }
  private reshadow() { this.renderer.shadowMap.needsUpdate = true; this.touch(); }

  // ---------------------------------------------------------------- design
  setDesign(x: Proposal | null) {
    this.clear(this.design); this.hits = null; this.notes = []; this.middle = x ? centroid(x.ring) : null; if (x) {
      const d = drawProposal(x, { ground: this.ground, night: this.uniforms.uNight, mat: (o, name = "") => { const k = name + JSON.stringify(o); let m = this.paints.get(k); if (!m) { m = this.mat(o); m.userData.keep = true; this.paints.set(k, m); } return m; }, trees: (t) => this.planted(t) }), line = this.outline(x.ring, x.mass.problems.length ? 0xe2574c : 0xe0457b, 0.35, true); this.hits = d.blocked; this.above = d.objects; this.floors = d.under.map((o) => { const g = new THREE.Group(); g.add(...o); g.visible = false; return g; }); this.design.add(...d.objects, ...this.floors); this.hole = x.plan.under?.ring ?? null; this.notes = [line, ...d.guides]; this.design.add(...this.notes); for (const n of this.notes) n.visible = !this.walk;
    } else { this.above = []; this.floors = []; this.hole = null; } this.fell(x ? x.mass.parts.filter((q) => !q.from || q.from === 0).map((q) => q.ring) : []); this.open(); this.reshadow();
  }
  private felled = new Set<number>();
  /** Trees a new building stands on are not drawn. They come back when it moves. */
  private fell(rings: Ring[]) {
    const now = new Set<number>(), b = rings.length ? bbox(rings.flat()) : null; if (b) this.site.trees.forEach((t, i) => { if (t.at[0] > b[0] && t.at[0] < b[2] && t.at[1] > b[1] && t.at[1] < b[3] && rings.some((r) => insidePoly(t.at, [r]))) now.add(i); });
    if (now.size === this.felled.size && [...now].every((i) => this.felled.has(i))) return;
    for (const o of this.groups.trees.children) { const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh) continue; const ids = m.userData.ids as number[] | undefined, a = m.instanceMatrix.array as Float32Array, keep = (m.userData.grown ??= a.slice()) as Float32Array; for (let k = 0; k < m.count; k++) { const i = ids ? ids[k] : k; if (now.has(i)) a.fill(0, k * 16, k * 16 + 15); else if (this.felled.has(i)) a.set(keep.subarray(k * 16, k * 16 + 16), k * 16); } m.instanceMatrix.needsUpdate = true; }
    this.felled = now;
  }
  private above: THREE.Object3D[] = []; private floors: THREE.Group[] = []; private hole: Ring | null = null; private level: number | null = null;
  /** Open the ground over a basement and look at one floor of it, or close it again with null. */
  lookUnder(level: number | null) { if (this.level === level) return; const first = this.level === null && level !== null; this.level = level; this.open(); this.reshadow(); if (first && this.hole && !this.walk) { const c = centroid(this.hole), y = this.ground(c), r = Math.sqrt(area(this.hole)), t = new THREE.Vector3(c[0], y - 2, -c[1]), v = this.camera.position.clone().sub(this.controls.target).setY(0).normalize(); this.go(t.clone().add(v.multiplyScalar(r * 0.95 + 8)).add(new THREE.Vector3(0, r * 1.5 + 14, 0)), t, 900); } }
  private open() { const on = this.level !== null && this.hole && this.hole.length <= 12 && !this.apart && this.floors.length > 0; this.pit.uPitOn.value = on ? 1 : 0; for (const o of this.above) o.visible = !on; if (this.level !== null || this.groups.trees.userData.cut) { this.groups.trees.userData.cut = on; for (const o of this.groups.trees.children) if (!o.userData.rim && !o.userData.plate) o.visible = !on; } this.floors.forEach((g, i) => { g.visible = !!on && i >= this.level! - 1; }); if (on) { const r = ccw(this.hole!); this.pit.uPit.value.forEach((v, i) => { const a = r[i], b = r[(i + 1) % r.length]; if (!a) return v.set(0, 0, 1e9); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n: P = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; return v.set(n[0], n[1], n[0] * a[0] + n[1] * a[1]); }); } this.touch(); }
  private paints = new Map<string, THREE.MeshStandardMaterial>(); private middle: P | null = null; private hits: ((p: P) => boolean) | null = null; private notes: THREE.Object3D[] = [];
  private planted(t: { at: P; h: number; r: number }[]) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.InstancedMesh((this.young ??= crown(2)), (this.leaf ??= this.leaves()), t.length), k = new THREE.InstancedMesh((this.stem ??= trunkShape()), (this.bark ??= Object.assign(this.mat({ color: 0x6b5844 }), { userData: { keep: true } })), t.length), col = new THREE.Color(0x7fa558); t.forEach((x, i) => { const y = this.ground(x.at) + 0.3, w = x.h * 0.7; c.setMatrixAt(i, m.compose(new THREE.Vector3(x.at[0], y + x.h * 0.04, -x.at[1]), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), x.r * 40), new THREE.Vector3(w, x.h, w))); c.setColorAt(i, col); k.setMatrixAt(i, m.compose(new THREE.Vector3(x.at[0], y + x.h * 0.22, -x.at[1]), q.identity(), new THREE.Vector3(0.026 * x.h, x.h * 0.46, 0.026 * x.h))); }); k.userData.keep = true; c.castShadow = k.castShadow = true; c.userData.keep = true; return [c, k]; }
  private bark: THREE.MeshStandardMaterial | null = null; private young: THREE.BufferGeometry | null = null; private stem: THREE.BufferGeometry | null = null; private leaf: THREE.MeshStandardMaterial | null = null;
  preview(ring: Ring | null, ok: boolean) { this.clear(this.hover); if (ring && ring.length > 1) { const c = ok ? 0x1fae74 : 0xe2574c; this.hover.add(this.outline(ring, c, 0.8)); if (ring.length > 2) { const m = new Mesher(); flat(m, [ring], (p) => this.ground(p) + 0.5); this.hover.add(new THREE.Mesh(m.build(), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthTest: false }))); } } this.touch(); }
  private outline(r: Ring, color: number, w: number, deep = false) { const m = new Mesher(); r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.01) ribbon(m, [a, b], w, (p) => this.ground(p) + 0.6, true, 6); }); const x = new THREE.Mesh(m.build(), new THREE.MeshBasicMaterial({ color, depthTest: deep, polygonOffset: deep, polygonOffsetFactor: -12, polygonOffsetUnits: -12 })); x.renderOrder = 20; return x; }
  private clear(g: THREE.Object3D) { g.traverse((o) => { if (o.userData.keep) return; const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { if (x.userData.keep) return; (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); }); }); g.clear(); }

  // ---------------------------------------------------------------- camera
  private go(pos: THREE.Vector3, target: THREE.Vector3, ms = 900, done?: () => void, firm = !!done) { if (matchMedia("(prefers-reduced-motion: reduce)").matches) ms = 1; this.fly = { t0: performance.now(), ms, p0: this.camera.position.clone(), p1: pos, q0: this.controls.target.clone(), q1: target, f0: this.camera.fov, f1: this.walk ? this.camera.fov : this.explode.to ? FLAT : FOV, done, firm }; this.touch(); }
  /** Where to stand so a round model of radius R and height H fills the free part of the screen. */
  private fit(dir: THREE.Vector3, H: number, half = this.site.radius, mid = new THREE.Vector3(0, H / 2, 0), side = H ? 190 : 40) {
    const { clientWidth: w, clientHeight: h } = this.el, R = this.site.radius, v = ((this.explode.to ? FLAT : FOV) * Math.PI) / 360, d = dir.clone().normalize(), fh = Math.max(0.3, (h - Math.abs(this.free.top) - 110) / h), fw = Math.max(0.3, (w - this.free.left - this.free.right - side) / w);
    const tall = R * d.y + (H / 2) * Math.sqrt(1 - d.y * d.y), dist = Math.max(tall / (Math.tan(v) * fh), half / (Math.tan(v) * (w / h) * fw)) + R * 0.75; return [mid.clone().addScaledVector(d, dist), mid] as const;
  }
  /** Nearer (below 1) or farther (above 1). Pressing again during the move goes on from where it was heading. */
  zoom(k: number) { const f = this.fly; if (this.walk || f?.firm || this.tracks || (f && f.f0 !== f.f1)) return; const t = (f?.q1 ?? this.controls.target).clone(), v = (f?.p1 ?? this.camera.position).clone().sub(t); this.go(t.clone().add(v.setLength(THREE.MathUtils.clamp(v.length() * k, this.controls.minDistance, this.controls.maxDistance))), t, 260); }
  private home = new THREE.Vector3(0.5, 0.62, 0.8);
  view(k: "home" | "top" | "axon") { this.go(...this.fit(k === "top" ? new THREE.Vector3(0, 1, 0.001) : k === "axon" ? new THREE.Vector3(1, 0.82, 1) : this.home, 0)); }
/** Fly to a spot. Keeps the side you were looking from, unless a building is in the way there: then the nearest side with a clear view. */
  focus(p: P, d = 90) {
    const t = new THREE.Vector3(p[0], this.ground(p) + 4, -p[1]), v = this.camera.position.clone().sub(this.controls.target).normalize(); v.y = Math.max(0.55, v.y); v.normalize(); let best = v, least = Infinity;
    for (const turn of [0, 30, -30, 60, -60, 90, -90, 130, -130, 180]) for (const up of [0, 0.35]) { const w = v.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (turn * Math.PI) / 180); w.y += up; w.normalize(); const hid = this.hidden(t, w, d) + Math.abs(turn) / 1000 + up / 10; if (hid < least - 1e-9) { least = hid; best = w; } if (least < 0.001) break; }
    this.go(t.clone().addScaledVector(best, d), t);
  }
  /** How much of the way from a spot to the camera runs through buildings. */
  private hidden(t: THREE.Vector3, w: THREE.Vector3, d: number) { let n = 0; for (let k = 10; k < d; k += 3) { const x = t.x + w.x * k, y = t.y + w.y * k, q: P = [x, -(t.z + w.z * k)]; if (this.grid.get(`${Math.floor(q[0] / 12)},${Math.floor(q[1] / 12)}`)?.some((i) => { const b = this.site.buildings[i]; return this.b.base[i] + b.h + 1 > y && insidePoly(q, b.rings); })) n++; } return n; }
  /** True from the moment plates leave the model until they are all back. Exports need the model in place. */
  get apart() { return this.explode.to === 1 || this.explode.now > 0 || !!this.tracks; }
  setExplode(on: boolean) {
    const to = on ? 1 : 0; if (this.explode.to === to) return; if (this.walk) this.stopWalk(); this.focused = null; this.explode.to = to;
    if (on) for (const [k, v] of this.built) if (v === "failed") this.built.delete(k);
    this.arrange(1700); if (!on) this.go(...this.fit(this.home, 0), 1700); this.setExtra("sunpath", this.wantPath); this.park(); this.fill(); this.light();
  }
  /** Which analysis plates belong in the stack. */
  setPlates(on: Record<AnalysisKey, boolean>) { if (ANALYSES.every((k) => this.on[k] === on[k])) return; this.on = { ...on }; if (this.focused && this.focused in ANALYSIS && !on[this.focused as AnalysisKey]) this.focused = null; if (this.explode.to) { this.arrange(1000); this.fill(); } }
  setLayout(l: Layout, spacing: number) { if (this.layout === l && this.spacing === spacing) return; const slide = this.layout === l; this.layout = l; this.spacing = spacing; if (this.explode.to && !this.focused) this.arrange(slide ? 260 : 1200); }
  setSettings(o: Settings) { this.opt = o; clearTimeout(this.later); if (this.explode.to) this.fill(); else this.later = setTimeout(() => this.fill(), 1500); } // nobody can see the plates now, so wait until the slider rests
  private later: ReturnType<typeof setTimeout> | undefined;
  /** Study one plate on its own, or null to see them all again. */
  study(k: PlateKey | null) { if (!this.explode.to || this.focused === k) return; if (this.tracks) { this.explode.t0 = -1e9; this.stepExplode(performance.now()); } this.focused = k; this.reveal(); if (k) this.go(...this.fit(k === "under" ? new THREE.Vector3(0.45, 0.48, 0.8) : new THREE.Vector3(0.35, 0.95, 0.62), 0, this.site.radius, this.groups[k].position.clone()), 900); else this.arrange(900); this.touch(); }
  private shown() { return PLATES.filter((k) => (k in ANALYSIS ? this.on[k as AnalysisKey] : this.visible[k as LayerKey])); }
  private reveal() { for (const k of PLATES) this.groups[k].visible = this.focused ? k === this.focused : k in ANALYSIS ? this.explode.to === 1 && this.on[k as AnalysisKey] : this.visible[k as LayerKey]; this.design.visible = !this.focused || this.focused === "buildings"; const g = this.scene.getObjectByName("guide"); if (g) g.visible = !this.focused && !this.spreadOut && this.explode.now > 0.01; }
  /** Plates far away need a deeper view, and a nearer near-plane would make surfaces flicker. */
  private lens() { const R = this.site.radius, up = this.apart, k = up ? Math.tan((FOV * Math.PI) / 360) / Math.tan((this.camera.fov * Math.PI) / 360) : 1, d = this.camera.position.distanceTo(this.controls.target), near = up ? Math.max(1, (d - R * 9) * 0.6, d * 0.04) : 1, far = up ? d + R * 30 : R * 14; this.controls.maxDistance = R * (up ? 70 * k : 7); this.controls.minDistance = up ? R * 0.5 * k : 14; if (Math.abs(this.camera.near - near) > near * 0.02 || Math.abs(this.camera.far - far) > far * 0.02) { this.camera.near = near; this.camera.far = far; this.camera.updateProjectionMatrix(); } }
  private static STACK = new THREE.Vector3(0.55, 0.5, 0.85); private static GRID = new THREE.Vector3(0.5, 0.6, 0.82);
  private plan() {
    const n = this.shown().length, { clientWidth: w, clientHeight: h } = this.el, R = this.site.radius, W = w - this.free.left - this.free.right - 60, H = h - Math.abs(this.free.top) - 130, tilt = Math.asin(SiteScene.GRID.y / SiteScene.GRID.length());
    const grid = this.layout === "grid", cols = grid ? columns(n, W, H, 1.6, tilt) : 1, rows = Math.ceil(n / cols), dir = grid ? SiteScene.GRID : SiteScene.STACK, right = new THREE.Vector3(dir.z, 0, -dir.x).normalize(); return { n, grid, cols, rows, dir, right, gap: R * (grid ? 1.6 : (n > 9 ? 0.21 : 0.36) * this.spacing), step: R * 2.3 };
  }
  private spread() { const q = this.plan(), R = this.site.radius, dome = this.on.sunpath ? R * 0.95 : 0, H = (q.rows - 1) * q.gap + dome, foot = q.grid ? R * 0.35 : 0; return this.fit(q.dir, H + foot, R + ((q.cols - 1) * q.step) / 2, q.right.clone().multiplyScalar(((q.cols - 1) * q.step) / 2).setY((H - foot) / 2), q.grid ? 50 : this.el.clientWidth < 768 ? 40 : 190); }
  /** Send every plate from where it is now to where it belongs. A tower rises top first. In a grid the model lifts and the analyses are dealt out after it. */
  private arrange(ms: number) {
    if (this.focused) { this.focused = null; this.reveal(); }
    const up = !!this.explode.to, q = this.plan(), list = this.shown(), still = matchMedia("(prefers-reduced-motion: reduce)").matches; this.spreadOut = q.grid; const extra = list.filter((k) => k in ANALYSIS).length || 1;
    this.tracks = PLATES.map((k) => {
      const g = this.groups[k], a = k in ANALYSIS, i = list.indexOf(k), here = up && i >= 0, p1 = here ? q.right.clone().multiplyScalar(Math.floor(i / q.rows) * q.step).setY((i % q.rows) * q.gap) : new THREE.Vector3(); let s0 = a ? g.scale.x : 1;
      if (a && here && (!g.visible || g.scale.x < 0.01)) { g.position.set(0, this.site.radius * 0.2, 0); s0 = 0.001; } if (a && !g.visible && !here) s0 = 0.001;
      const order = !q.grid && here ? 0.5 * (1 - i / Math.max(1, list.length - 1)) : a ? 0.2 + 0.3 * (ANALYSES.filter((x) => this.on[x]).indexOf(k as AnalysisKey) / extra) : 0.2 * (1 - LAYERS.indexOf(k as LayerKey) / (LAYERS.length - 1)); return { k, p0: g.position.clone(), p1, s0, s1: a ? (here ? 1 : 0.001) : 1, delay: up ? Math.max(0, order) : (0.5 - Math.max(0, order)) * 0.35 };
    });
    for (const t of this.tracks) { this.groups[t.k].scale.setScalar(t.s0); if (t.k in ANALYSIS) this.groups[t.k].visible = t.s0 > 0.01 || t.s1 > 0.01; else this.groups[t.k].visible = this.visible[t.k as LayerKey]; }
    this.design.visible = true; this.explode = { ...this.explode, from: this.explode.now, t0: performance.now(), ms: still ? 1 : ms }; if (up) this.go(...this.spread(), ms > 1000 ? ms * 0.65 : ms); this.touch(); // the camera gets there before the last plate does
  }
  private stepExplode(now: number) {
    const x = this.explode, t = Math.min(1, (now - x.t0) / x.ms), v = (x.now = x.from + (x.to - x.from) * t);
    for (const { k, p0, p1, s0, s1, delay } of this.tracks ?? []) { const u = ease(Math.max(0, Math.min(1, (t - delay) / 0.5))), g = this.groups[k]; g.position.lerpVectors(p0, p1, u); g.scale.setScalar(s0 + (s1 - s0) * u); }
    this.sun.shadow.intensity = 1 - Math.min(1, v * 3); this.design.position.copy(this.groups.buildings.position);
    for (const r of this.rings) ((r as THREE.Mesh).material as THREE.Material & { opacity: number }).opacity = v * (r.userData.rim ? 0.55 : this.spreadOut || this.shown().length > 9 ? 0.75 : 0.16);
    const g = this.scene.getObjectByName("guide") as THREE.LineSegments; g.visible = v > 0.01 && !this.spreadOut; g.scale.y = Math.max(0.001, ...this.shown().map((k) => this.groups[k].position.y)); (g.material as THREE.LineDashedMaterial).opacity = v * 0.45;
    if (t === 1) { this.tracks = null; x.now = x.to; this.reveal(); this.park(); this.light(); } return t < 1;
  }
  // ---------------------------------------------------------------- traffic
  private jam: TrafficView | null = null; private carsWarm = false; private carsReady = false; private drive = { on: false, rate: 1, flow: true }; private hour = roadsAt("2026-01-05", 1110); private flowAt = 0;
  private cars() { if (!this.jam) { this.jam = new TrafficView(this.site, this.ground, (i) => { this.ev.traffic?.(i); if (!this.carsWarm) { this.carsWarm = true; void this.compile(this.jam!.group).then(() => { if (this.alive) { this.carsReady = true; this.park(); this.touch(); } }); } const n = performance.now(); if (this.explode.to && this.on.traffic && this.drive.on && n - this.flowAt > 6000) { this.flowAt = n; this.built.delete("traffic"); this.fill(); } this.touch(); }, (e) => this.ev.traffic?.(null, e), this.hour, this.uniforms.uNight); this.jam.group.userData.stay = true; this.jam.setRate(this.drive.on ? this.drive.rate : 0); this.jam.showFlow(this.drive.flow); this.park(); } return this.jam; }
  setTraffic(d: { on: boolean; rate: number; flow: boolean }) { const was = this.drive; this.drive = d; if (!this.jam) { if (d.on) this.cars(); return; } if (d.on !== was.on || d.rate !== was.rate) this.jam.setRate(d.on ? d.rate : 0); this.park(); this.touch(); }
  /** On the streets of the model, or on its own plate once the model is apart. */
  private park() { const v = this.jam; if (!v) return; const up = this.explode.to === 1; (up ? this.groups.traffic : this.scene).add(v.group); v.group.visible = this.carsReady && (up ? this.on.traffic : this.drive.on && !this.apart); v.size = up ? 1.5 : 1; v.showFlow(!up && this.drive.flow && !this.walk); v.redraw(); }
  // ---------------------------------------------------------------- analysis plates
  private sig(k: AnalysisKey) { return [this.theme, ...(DEPENDS[k] ?? []).map((d) => this.opt[d])].join("|"); }
  /** Draw whatever is missing or out of date, one picture at a time, the slowest (open sky) last. Slow downloads get their own lane so they hold nothing up. */
  private fill() { if (this.explode.to || this.ready) for (const lane of [["people", "flood", "heat", "vegetation"], ["roofs", "wind"], ["traffic"], null]) void this.run(lane as AnalysisKey[] | null); }
  private async run(lane: AnalysisKey[] | null) {
    const id = lane?.[0] ?? "local", net = ["people", "flood", "heat", "vegetation", "roofs", "wind", "traffic"], keys = lane ?? [...ANALYSES.filter((k) => !net.includes(k) && k !== "sky"), "sky" as const]; if (this.busy.has(id)) return; this.busy.add(id);
    for (;;) {
      await this.calm(); const k = keys.find((x) => this.on[x] && this.built.get(x) !== "failed" && this.built.get(x) !== this.sig(x)); if (!k || !this.alive) break; const sig = this.sig(k); await (this.shared ??= this.plates.prepare(this.theme, () => this.calm())); if (!this.alive) break;
      try { const { objects, info } = await this.plates.build(k, this.theme, this.opt); if (!this.alive) { objects.forEach((o) => this.clear(o)); return; } await this.calm(); if (!this.alive) return; const g = new THREE.Group(); g.add(...objects); await this.compile(g); await this.calm(); if (!this.alive) return; this.swap(k, objects); this.built.set(k, sig); this.ev.info?.(k, info); }
      catch (e) { if (!this.alive) return; this.built.set(k, "failed"); this.ev.info?.(k, { legend: [], fact: "", note: e instanceof Error ? e.message : "This plate could not be drawn." }); }
      this.touch();
    }
    this.busy.delete(id);
  }
  /** Resolves when nothing is moving, so drawing a plate never costs a frame of an animation. Plates are drawn ahead of time while the site sits still. */
  private calm(): Promise<void> { return (this.turn = this.turn.then(() => this.still())); } private turn = Promise.resolve(); private shared?: Promise<void>; // one at a time: two lanes must not both use the same frame
  private async still() { do await new Promise((r) => setTimeout(() => requestAnimationFrame(r), this.explode.to ? 8 : 60)); while (this.alive && (this.tracks || this.fly || this.walk || this.down || (!this.explode.to && (this.quiet < 0.25 || (this.drive.on && this.drive.rate > 0))))); }
  private swap(k: AnalysisKey, add: THREE.Object3D[]) { const g = this.groups[k]; for (const o of g.children.filter((c) => !c.userData.rim && !c.userData.stay)) { g.remove(o); this.clear(o); } g.add(...add); for (const o of add) o.traverse((x) => { const t = ((x as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined)?.map; if (t) this.renderer.initTexture(t); }); }
  private plateAt(cx: number, cy: number): PlateKey | null { const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), this.camera); const { origin: o, direction: d } = ray.ray; let best: PlateKey | null = null, m = Infinity; for (const k of this.shown()) { const p = this.groups[k].position, t = (p.y - o.y) / d.y; if (t > 0 && t < m && Math.hypot(o.x + d.x * t - p.x, o.z + d.z * t - p.z) < this.site.radius) { m = t; best = k; } } return best; }

  // ---------------------------------------------------------------- walking
  startWalk(at?: P, look?: P) {
    if (this.walk) return; if (this.apart) { this.focused = null; this.explode.to = 0; this.camera.position.sub(this.controls.target).multiplyScalar(Math.tan((this.camera.fov * Math.PI) / 360) / Math.tan((FOV * Math.PI) / 360)).add(this.controls.target); this.camera.fov = FOV; this.arrange(1); this.stepExplode(performance.now() + 10); this.setExtra("sunpath", this.wantPath); }
    const p = at && !this.blocked(at) ? at : this.streetNear([0, 0]), g = this.ground(p);
    const r = this.site.roads.find((x) => x.line.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01)), i = r ? r.line.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01) : 0, n = r ? r.line[i + 1] ?? r.line[i - 1] : ([p[0], p[1] + 1] as P), yaw = look ? Math.atan2(-(look[0] - p[0]), look[1] - p[1]) : Math.atan2(-(n[0] - p[0]), n[1] - p[1]);
    const eye = new THREE.Vector3(p[0], g + EYE, -p[1]);
    this.go(eye, eye.clone().add(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))), 1400, () => { this.walk = { yaw, pitch: 0, keys: new Set(), bob: 0 }; this.camera.near = 0.1; this.camera.fov = 68; this.resize(); this.light(); this.ev.walk?.(true); });
  }
  stopWalk() { const w = this.walk; if (!w) return; this.walk = null; if (document.pointerLockElement) document.exitPointerLock(); this.camera.near = 1; this.camera.fov = 38; this.resize(); this.light(); const c = this.middle; if (c) { const t = new THREE.Vector3(c[0], this.ground(c) + 4, -c[1]); this.go(t.clone().add(new THREE.Vector3(0.5, 0.75, 0.8).multiplyScalar(90)), t, 1200, undefined, true); } else this.go(...this.fit(this.home, 0), 1200, undefined, true); this.ev.walk?.(false); }
  key(k: string, on: boolean) { if (this.walk) { if (on) this.walk.keys.add(k); else this.walk.keys.delete(k); this.touch(); } }
  look(dx: number, dy: number) { if (!this.walk) return; this.walk.yaw -= dx * 0.0023; this.walk.pitch = Math.max(-1.3, Math.min(1.3, this.walk.pitch - dy * 0.0023)); this.touch(); }
  private streetNear(c: P): P { let best: P = c, m = Infinity; for (const r of this.site.roads) if (!r.bridge && !r.tunnel && r.c !== "standard_gauge") for (const p of r.line) { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < m && Math.hypot(...p) < this.site.radius * 0.95 && !this.blocked(p)) { m = d; best = p; } } return best; }
  private blocked(p: P) { if (Math.hypot(p[0], p[1]) > this.site.radius - 1 || this.hits?.(p)) return true; if (!this.visible.buildings) return false; const l = this.grid.get(`${Math.floor(p[0] / 12)},${Math.floor(p[1] / 12)}`); return !!l?.some((i) => { const r = this.site.buildings[i].rings; return insidePoly(p, r) || r.some((q) => q.some((a, j) => pointSeg(p, a, q[(j + 1) % q.length]) < BODY)); }); }
  private stepWalk(dt: number) {
    const w = this.walk!, k = w.keys, f = +(k.has("w") || k.has("arrowup")) - +(k.has("s") || k.has("arrowdown")), s = +(k.has("d") || k.has("arrowright")) - +(k.has("a") || k.has("arrowleft")), moving = !!(f || s), c = this.camera.position;
    if (moving) { const L = Math.hypot(f, s), v = (k.has("shift") ? 9 : 3.2) * dt, dx = ((-Math.sin(w.yaw) * f + Math.cos(w.yaw) * s) / L) * v, dy = ((Math.cos(w.yaw) * f + Math.sin(w.yaw) * s) / L) * v, p: P = [c.x, -c.z]; if (!this.blocked([p[0] + dx, p[1]])) p[0] += dx; if (!this.blocked([p[0], p[1] + dy])) p[1] += dy; c.x = p[0]; c.z = -p[1]; w.bob += v * 1.9; }
    const y = this.ground([c.x, -c.z]) + EYE + (moving ? Math.sin(w.bob) * 0.035 : 0); c.y += (y - c.y) * Math.min(1, dt * 14); this.camera.rotation.set(w.pitch, w.yaw, 0, "YXZ"); this.dome.position.copy(c); return moving;
  }

  // ---------------------------------------------------------------- input
  groundAt(cx: number, cy: number): P | null { const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), this.camera); const { origin: o, direction: d } = ray.ray; if (d.y > -0.01) return null; let y = 0, p: P = [0, 0]; for (let i = 0; i < 6; i++) { const t = (y - o.y) / d.y; p = [o.x + d.x * t, -(o.z + d.z * t)]; if (Math.hypot(...p) > this.site.radius * 1.5) return null; y = this.ground(p); } return Math.hypot(...p) <= this.site.radius ? p : null; }
  buildingAt(cx: number, cy: number): Building | null { if (!this.visible.buildings) return null; const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), this.camera); const h = ray.intersectObject(this.bMesh, false)[0]; if (!h) return null; let a = 0, b = this.site.buildings.length; while (b - a > 1) { const m = (a + b) >> 1; if (this.b.ranges[m] <= h.faceIndex!) a = m; else b = m; } return this.site.buildings[a]; }
  private bind() {
    const c = this.renderer.domElement, o = { signal: this.abort.signal };
    c.addEventListener("pointerdown", (e) => { this.down = [e.clientX, e.clientY]; if (this.walk && e.pointerType === "mouse") c.requestPointerLock?.(); }, o);
    // whoever takes hold of the model while it flies somewhere gets it at once
    const take = () => { const f = this.fly; if (f && !f.firm && f.f0 === f.f1 && !this.tracks) this.fly = null; }; c.addEventListener("wheel", take, { ...o, capture: true, passive: true }); c.addEventListener("pointerdown", take, { ...o, capture: true });
    c.addEventListener("pointermove", (e) => { if (this.walk) { if (document.pointerLockElement === c || (e.buttons && e.pointerType !== "mouse")) this.look(e.movementX, e.movementY); } else if (this.ev.ground && !e.buttons) this.ev.ground(this.groundAt(e.clientX, e.clientY), false); }, o);
    c.addEventListener("pointerup", (e) => { const d = this.down; this.down = null; if (!d || this.walk || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return; if (this.explode.to && this.focused !== "buildings") { const k = this.focused ? null : this.plateAt(e.clientX, e.clientY); if (k) this.ev.plate?.(k); } else if (this.picking) this.ev.pick?.(this.buildingAt(e.clientX, e.clientY)); else this.ev.ground?.(this.groundAt(e.clientX, e.clientY), true); }, o);
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable]");
    addEventListener("keydown", (e) => { if (!this.walk || typing(e)) return; const k = e.key.toLowerCase(); if (k === "escape" && !document.pointerLockElement) return this.stopWalk(); if (["w", "a", "s", "d", "shift"].includes(k) || k.startsWith("arrow")) { e.preventDefault(); this.key(k, true); } }, o);
    addEventListener("keyup", (e) => this.key(e.key.toLowerCase(), false), o); addEventListener("blur", () => this.walk?.keys.clear(), o);
  }

  // ---------------------------------------------------------------- loop
  touch() { this.dirty = true; }
  private free = { left: 0, top: 0, right: 0 };
  /** Pixels covered by panels on each side, so the model stays centred in what is left. */
  setInsets(left: number, top: number, right = 0) { const first = !this.free.top; this.free = { left, top, right }; if (first) { this.shift = [(left - right) / 2, top / 2]; this.resize(); } this.touch(); if (first) this.camera.position.copy(this.fit(this.home, 0)[0]); }
  private resize() { const { clientWidth: w, clientHeight: h } = this.el; if (!w || !h) return; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.offset(); this.touch(); }
  private shift: [number, number] = [0, 0]; private quiet = 0; private ready = false;
  private offset() { const { clientWidth: w, clientHeight: h } = this.el, k = this.walk ? 0 : 1; this.camera.setViewOffset(w, h, -this.shift[0] * k, -this.shift[1] * k, w, h); this.camera.updateProjectionMatrix(); }
  private tick = (now: number) => {
    if (!this.alive) return; this.raf = requestAnimationFrame(this.tick); if (!this.warm) { this.last = now; return; } const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016), gap = now - this.last; this.last = now; let busy = false;
    this.controls.enabled = !this.walk && !this.fly?.firm; // worked out each time, so an interrupted flight can never leave the mouse locked
    if (this.tracks) { this.stepExplode(now); busy = true; }
    if (this.fly) { const f = this.fly, t = Math.min(1, (now - f.t0) / f.ms), e = ease(t); this.controls.target.lerpVectors(f.q0, f.q1, e);
      if (f.f0 === f.f1) this.camera.position.lerpVectors(f.p0, f.p1, e);
      else { // change lens without the model seeming to jump
        const a = f.p0.clone().sub(f.q0), b = f.p1.clone().sub(f.q1), T = (x: number) => Math.tan((x * Math.PI) / 360), fov = 2 * Math.atan(1 / THREE.MathUtils.lerp(1 / T(f.f0), 1 / T(f.f1), e)) * (180 / Math.PI), size = THREE.MathUtils.lerp(a.length() * T(f.f0), b.length() * T(f.f1), e); this.camera.position.copy(this.controls.target).addScaledVector(a.normalize().lerp(b.normalize(), e).normalize(), size / T(fov)); this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      this.camera.lookAt(this.controls.target); busy = true; if (t === 1) { this.fly = null; f.done?.(); } }
    else if (this.walk) { this.stepWalk(dt); busy = this.walk.keys.size > 0 || busy; } else if (this.controls.enabled) this.controls.update();
    const w = this.walk ? 0 : (this.free.left - this.free.right) / 2, y = this.walk ? 0 : this.free.top / 2; if (Math.abs(w - this.shift[0]) + Math.abs(y - this.shift[1]) > 0.5) { const k = this.walk ? 1 : Math.min(1, dt * 7); this.shift = [this.shift[0] + (w - this.shift[0]) * k, this.shift[1] + (y - this.shift[1]) * k]; this.offset(); busy = true; }
    if (!this.walk && (this.dirty || busy)) this.lens();
    const cars = this.jam?.update(now) ?? false; // traffic redraws the picture without counting as the person moving it
    if (!this.dirty && !busy) this.quiet += dt; else this.quiet = 0;
    if (!this.dirty && !busy && !cars) { this.slow = 0; if (this.quiet > 1.2 && !this.ready) { this.ready = true; this.fill(); } return; } // nothing changed: draw nothing
    this.dirty = false; this.renderer.render(this.scene, this.camera); if (!this.told) { this.told = true; requestAnimationFrame(() => this.ev.shown?.()); } const i = this.renderer.info.render; this.stats = { fps: gap ? 1000 / gap : 0, calls: i.calls, triangles: i.triangles };
    if (this.busy.size) this.slow = 0; else if (gap < 200) this.slow = this.slow * 0.9 + gap * 0.1; if (this.slow > 24 && this.ratio > 0.85) { this.ratio = Math.max(0.85, this.ratio * 0.85); this.renderer.setPixelRatio(this.ratio); this.resize(); this.slow = 12; } // trade pixels for frame rate
    this.emit();
  };
  private emit() {
    const d = new THREE.Vector3(); this.camera.getWorldDirection(d); this.ev.heading?.((Math.atan2(d.x, -d.z) * 180) / Math.PI); if (!this.ev.labels) return; const { clientWidth: w, clientHeight: h } = this.el, v = new THREE.Vector3(), out: Label[] = [], R = this.site.radius;
    const put = (key: string, text: string, kind: Label["kind"], x: number, y: number, z: number, vis: boolean, sub?: string) => { v.set(x, y, z).project(this.camera); out.push({ key, text, sub, kind, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible: vis && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }); };
    const side = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0).normalize(), near = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().negate(), e = this.spreadOut ? near : side; let last = Infinity; // names sit on the near rim in a grid, on the right-hand rim in a stack
    for (const k of PLATES) { const p = this.groups[k].position; put(k, plateLabel(k), this.spreadOut ? "under" : "layer", p.x + e.x * R, p.y, p.z + e.z * R, this.explode.now > 0.6 && !this.focused && this.groups[k].visible && this.groups[k].scale.x > 0.6); const l = out[out.length - 1]; if (!this.spreadOut && l.visible) { if (last - l.y < 15) l.visible = false; else last = l.y; } } // in a squeezed tower, leave out names that would overlap
    for (const s of this.site.stations) put("s" + s.name, s.name, "station", s.at[0], this.ground(s.at) + 20 + this.groups.transit.position.y, -s.at[1], !this.walk && this.visible.transit && this.explode.now < 0.05, "Namma Metro"); this.ev.labels(out);
  }
  /** Average frame time while orbiting: used by the performance check, not by the app. */
  async measure(frames = 120) { const a = this.camera.position.clone(), t: number[] = []; for (let i = 0; i < frames; i++) { const q = a.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i / frames) * Math.PI * 2); this.camera.position.copy(q); this.camera.lookAt(0, 0, 0); this.touch(); await new Promise<void>((r) => requestAnimationFrame((n) => { t.push(n); r(); })); } this.camera.position.copy(a); this.touch(); const d = t.slice(1).map((x, i) => x - t[i]).sort((x, y) => x - y); return { avg: d.reduce((x, y) => x + y, 0) / d.length, p95: d[Math.floor(d.length * 0.95)], ratio: this.ratio, ...this.stats }; }
  png() { this.renderer.render(this.scene, this.camera); return new Promise<Blob>((ok, no) => this.renderer.domElement.toBlob((b) => (b ? ok(b) : no(new Error("Could not create the image"))), "image/png")); }
  dispose() { this.alive = false; this.street.uGlow.value?.dispose(); this.scene.add(this.spare); clearTimeout(this.later); this.jam?.dispose(); this.plates.dispose(); cancelAnimationFrame(this.raf); this.abort.abort(); this.ro.disconnect(); this.controls.dispose(); if (document.pointerLockElement) document.exitPointerLock(); this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }); }); this.sun.shadow.map?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove(); }
}
