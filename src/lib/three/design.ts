import * as THREE from "three";
import { area, bbox, centroid, dist, inside, isConvex, type P, type Ring } from "../geo/geometry";
import type { Basement } from "../geo/basement";
import type { Massing } from "../geo/placement";
import { clipConvex, type Part } from "../geo/shapes";
import { BAY, FOOT, onRing, type SitePlan } from "../geo/siteplan";
import type { Finish } from "../project";
import { extrude, flat, Mesher, ribbon, type Ground } from "./geometry";

export interface Proposal { ring: Ring; floorHeight: number; floors: number; finish: Finish; wallHeight: number; /** 1 for shops at street level, 2 for a shed, 3 for open parking decks. */ look: number; mass: Massing; plan: SitePlan }
interface Kit { ground: Ground; night: { value: number }; /** Same settings, same material: making new ones on every slider step is what would cost frames. */ mat: (o: THREE.MeshStandardMaterialParameters, name?: string) => THREE.MeshStandardMaterial; trees: (at: { at: P; h: number; r: number }[]) => THREE.Object3D[] }
const FACE: Record<Finish, number> = { plaster: 0xf0e9dc, brick: 0xb26a4d, glass: 0xc9d5d6, stone: 0xcdbd9f }, STYLE: Record<Finish, number> = { plaster: 0, brick: 1, glass: 2, stone: 3 }, WALL = 0.2;
const add = (p: P, d: P, k: number): P => [p[0] + d[0] * k, p[1] + d[1] * k], dir = (a: P, b: P): P => { const L = dist(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };

/** An upright box: `along` is its width direction. */
function post(m: Mesher, c: P, along: P, w: number, d: number, y0: number, y1: number) { const s: P = [-along[1], along[0]], q = (i: number, j: number) => add(add(c, along, (i * w) / 2), s, (j * d) / 2); extrude(m, [[q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]], y0, y1, 0); }
/** A surface that follows the ground, cut into small squares so a slope does not swallow it. */
function drape(m: Mesher, r: Ring, y: Ground) { if (!isConvex(r)) return flat(m, [r], y); const b = bbox(r), s = 4; for (let x = b[0]; x < b[2]; x += s) for (let z = b[1]; z < b[3]; z += s) { const c = clipConvex([[x, z], [x + s, z], [x + s, z + s], [x, z + s]], r); if (c.length > 2) flat(m, [c], y); } }
/** The stretches of a piece's outline that face the open air, not another piece on the same floors. */
function outside(p: Part, all: Part[]): [P, P][] {
  const out: [P, P][] = [], rest = all.filter((q) => q !== p && q.from < p.to && q.to > p.from);
  p.ring.forEach((a, i) => { const b = p.ring[(i + 1) % p.ring.length], L = dist(a, b); if (L < 0.05) return; const d = dir(a, b), n: P = [d[1], -d[0]], N = rest.length ? Math.max(1, Math.round(L / 0.4)) : 1; let s = -1; for (let k = 0; k <= N; k++) { const on = k < N && !rest.some((q) => inside(add(add(a, d, ((k + 0.5) * L) / N), n, 0.08), q.ring)); if (on && s < 0) s = k; if (!on && s >= 0) { out.push([add(a, d, (s * L) / N), add(a, d, (k * L) / N)]); s = -1; } } }); return out;
}

/** Windows and surface by finish. The pattern is illustration; size, height and floors are the design. */
function facade(m: THREE.MeshStandardMaterial, finish: Finish, floor: number, look: number, night: { value: number }) {
  if (m.userData.floor) { m.userData.floor.value = floor; m.userData.look.value = look; return m; } const uFloor = (m.userData.floor = { value: floor }), uLook = (m.userData.look = { value: look });
  m.customProgramCacheKey = () => "proposal";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uStyle: { value: STYLE[finish] }, uFloor, uLook, uNight: night });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aWall; varying vec2 vWall;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall=aWall;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vWall; uniform float uStyle; uniform float uFloor; uniform float uLook; uniform float uNight; float gWin; float gLit; float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float band(float x,float a,float b,float e){return smoothstep(a-e,a+e,x)*(1.-smoothstep(b-e,b+e,x));}")
      .replace("#include <color_fragment>", `#include <color_fragment>
gWin=0.; gLit=0.;
if(vWall.x>=0.){
  float bay=uStyle>1.5&&uStyle<2.5?1.5:3.; vec2 c=vec2(vWall.x/bay,vWall.y/uFloor), id=floor(c), f=fract(c), w=fwidth(c), e=w*.75+.004; float fade=1.-smoothstep(.25,.6,max(w.x,w.y));
  vec4 b=uStyle<.5?vec4(.2,.8,.3,.82):uStyle<1.5?vec4(.24,.76,.3,.84):uStyle<2.5?vec4(.035,.965,.12,.985):vec4(.3,.7,.14,.86);
  float shop=step(.5,uLook)*step(uLook,1.5)*step(vWall.y,uFloor)*step(0.,vWall.y), shed=step(1.5,uLook)*step(uLook,2.5), deck=step(2.5,uLook); b=mix(b,vec4(.03,.97,.02,.7),shop); if(shed>.5) b=vec4(.3,.7,.8,.92); if(deck>.5) b=vec4(-.1,1.1,.38,.95);
  gWin=band(f.x,b.x,b.y,e.x)*band(f.y,b.z,b.w,e.y)*fade;
  if(shed>.5) diffuseColor.rgb*=vec3(.82,.88,.92)*(1.-.12*step(.5,fract(vWall.x*2.2))*(1.-smoothstep(.2,.6,fwidth(vWall.x*2.2))));
  if(shop>.5){ float sign=band(f.y,.74,.97,e.y)*fade; diffuseColor.rgb=mix(diffuseColor.rgb,.25+.6*vec3(hh(id+1.),hh(id+5.),hh(id+9.)),sign*.75); } float mull=uStyle>1.5&&uStyle<2.5?0.:(1.-smoothstep(.012,.012+e.x,abs(f.x-.5)))*gWin;
  if(uStyle>.5&&uStyle<1.5){ vec2 q=vec2(vWall.x/.23,vWall.y/.076); q.x+=.5*mod(floor(q.y),2.); vec2 g=fract(q), x=fwidth(q); float near=1.-smoothstep(.3,.9,max(x.x,x.y)); diffuseColor.rgb*=1.+(hh(floor(q))-.5)*.3*near; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.55,.5),max(1.-step(.04,g.x),1.-step(.12,g.y))*.6*near); }
  if(uStyle>2.5){ vec2 q=vec2(vWall.x/1.2,vWall.y/.8), g=fract(q), x=fwidth(q); float near=1.-smoothstep(.2,.6,max(x.x,x.y)); diffuseColor.rgb*=1.+(hh(floor(q))-.5)*.12*near; diffuseColor.rgb*=1.-.35*max(1.-step(.012,g.x),1.-step(.018,g.y))*near; }
  vec3 glass=uStyle>1.5&&uStyle<2.5?vec3(.16,.3,.34):vec3(.13,.19,.22); diffuseColor.rgb=mix(diffuseColor.rgb,glass+.06*hh(id),gWin*.9); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75),mull*.8); gWin*=1.-mull;
  gLit=step(mix(mix(.5,.08,shop),.15,deck),hh(id*1.7+3.))*gWin; if(deck>.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.08,.08),gWin*.6); } else diffuseColor.rgb=vec3(.6,.58,.54);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,gWin);").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.74,.42)*gLit*uNight*1.1;");
  };
  return m;
}

/** Draws the proposal as it would stand: building, plot wall, gate, driveway, parking and planting. `walkable` is false where a person would bump into it. */
export function drawProposal(x: Proposal, kit: Kit): { objects: THREE.Object3D[]; /** Basement floors, top one first. Shown only when someone looks into them. */ under: THREE.Object3D[][]; guides: THREE.Object3D[]; blocked: (p: P) => boolean } {
  const { mass: M, plan } = x, g = kit.ground, out: THREE.Object3D[] = [], guides: THREE.Object3D[] = [], parts = M.parts, put = (m: Mesher, color: number, o: THREE.MeshStandardMaterialParameters = {}, cast = true, name = "") => { if (!m.count) return; const k = new THREE.Mesh(m.build(), kit.mat({ color, ...o }, name)); k.castShadow = cast; k.receiveShadow = true; k.userData.tag = "design"; out.push(k); return k; }, off = (n: number) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
  const base = Math.max(...(parts.length ? parts.flatMap((p) => p.ring) : x.ring).map(g)) + 0.15, low = Math.min(...x.ring.map(g)), first = base + M.stilt, H = x.floorHeight;

  // ground of the plot: planted, because setbacks must stay unpaved
  const lawn = new Mesher(); drape(lawn, x.ring, (p) => g(p) + 0.3); put(lawn, 0x8fae6b, off(8), false); const hard = new Mesher(); for (const r of [plan.drive, plan.path]) if (r) drape(hard, r, (p) => g(p) + 0.36); for (const b of plan.bays) if (!b.under) { const s: P = [-b.along[1], b.along[0]], q = (i: number, j: number) => add(add(b.at, b.along, (i * BAY[0]) / 2), s, (j * BAY[1]) / 2); drape(hard, [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], (p) => g(p) + 0.36); } put(hard, 0xb9b2a4, off(10), false);
  const way = new Mesher(); if (plan.access && plan.access.line.length > 1) ribbon(way, plan.access.line, plan.access.width, (p) => g(p) + 0.33, false, 3); put(way, 0x8d908e, off(9), false);

  // building
  const body = new Mesher(), trim = new Mesher(), dark = new Mesher();
  for (const p of parts) {
    const y0 = first + p.from * H, y1 = first + p.to * H; extrude(body, [p.ring], y0, y1, p.from || M.stilt ? 0 : base - low + 0.4);
    const faces = outside(p, parts), slab = (a: P, b: P, t: number, lo: number, hi: number) => { const d = dir(a, b), n: P = [d[1], -d[0]]; extrude(trim, [[add(a, n, -0.05), add(b, n, -0.05), add(b, n, t), add(a, n, t)].reverse() as Ring], lo, hi, 0); };
    for (const [a, b] of faces) { if (x.finish !== "glass" && p.to - p.from <= 40) for (let f = p.from; f < p.to; f++) slab(a, b, 0.12, first + f * H - 0.1, first + f * H + 0.1); slab(a, b, 0.08, y1 - 0.05, y1 + 0.95); }
    if (M.stilt && !p.from) { extrude(trim, [p.ring], first - 0.3, first, 0); const d0 = dir(p.ring[0], p.ring[1]), done: P[] = []; for (const [a, b] of faces) { const L = dist(a, b), N = Math.max(1, Math.round(L / 4.5)), d = dir(a, b), n: P = [d[1], -d[0]]; for (let i = 0; i < N; i++) { const c = add(add(a, d, (i * L) / N + 0.3), n, -0.35); if (inside(c, p.ring) && done.every((q) => dist(q, c) > 3.2) && done.push(c)) post(trim, c, d0, 0.4, 0.4, low - 0.3, first); } } }
  }
  if (M.stilt && parts.length) { const p = parts.filter((q) => !q.from).sort((a, b) => area(b.ring) - area(a.ring))[0], c = centroid(p.ring), d = dir(p.ring[0], p.ring[1]); post(trim, c, d, 3.2, 3.2, low - 0.3, first); const floor = new Mesher(); for (const q of parts) if (!q.from) extrude(floor, [q.ring], low, base, 0.4); put(floor, 0xa09c94); }
  for (const id of new Set(parts.map((p) => p.block))) { const top = parts.filter((p) => p.block === id && p.to === x.floors).sort((a, b) => area(b.ring) - area(a.ring))[0]; if (!top || area(top.ring) <= 45 || x.look === 2) continue; const c = centroid(top.ring), d = dir(top.ring[0], top.ring[1]), y = first + x.floors * H; post(trim, c, d, 3, 4, y, y + 2.5); post(dark, c, d, 1.7, 1.7, y + 2.5, y + 3.9); }
  if (plan.entrance && !M.stilt) { const { at, out: n } = plan.entrance, d: P = [-n[1], n[0]]; post(trim, add(at, n, 0.45), d, 2.6, 1.7, base + 2.45, base + 2.62); post(dark, add(at, n, -0.2), d, 1.5, 0.5, base, base + 2.2); post(trim, add(at, n, 0.4), d, 1.9, 1.2, low - 0.2, base); }
  if (body.count) { const k = put(body, FACE[x.finish], { roughness: 0.85 }, true, "face")!; facade(k.material as THREE.MeshStandardMaterial, x.finish, H, x.look, kit.night); } put(trim, 0xe9e7e0); put(dark, 0x35403c, { roughness: 0.5 });

  // wall and gate
  const wall = new Mesher(), cap = new Mesher(), iron = new Mesher(), h = x.wallHeight;
  if (h > 0) {
    for (const [a, b] of plan.wall) { const L = dist(a, b), N = Math.max(1, Math.ceil(L / 3)), d = dir(a, b); for (let i = 0; i < N; i++) { const p = add(a, d, (i * L) / N), q = add(a, d, ((i + 1) * L) / N), y = Math.max(g(p), g(q)), c: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; post(wall, c, d, L / N + (i + 1 === N || !i ? WALL / 2 : 0), WALL, Math.min(g(p), g(q)) - 0.4, y + h); post(cap, c, d, L / N + 0.06, WALL + 0.1, y + h, y + h + 0.07); } }
    const G = plan.gate; if (G) {
      const y = g(G.at), leaf = (hinge: P, d: P, w: number) => { for (const z of [0.35, h * 0.55 + 0.2, h + 0.05]) post(iron, add(hinge, d, w / 2), d, w, 0.06, y + z, y + z + 0.07); const N = Math.max(3, Math.round(w / 0.16)); for (let i = 0; i <= N; i++) post(iron, add(hinge, d, (i * w) / N), d, 0.03, 0.03, y + 0.35, y + h + 0.1); }, half = G.width / 2, swing = (s: number): P => { const c = Math.cos(1.2), k = Math.sin(1.2); return [-s * G.along[0] * c - G.out[0] * k, -s * G.along[1] * c - G.out[1] * k]; };
      for (const s of [-1, 1]) { const p = add(G.at, G.along, s * (half + 0.18)); post(wall, p, G.along, 0.4, 0.4, y - 0.4, y + h + 0.35); post(cap, p, G.along, 0.5, 0.5, y + h + 0.35, y + h + 0.45); leaf(add(G.at, G.along, s * (half - 0.04)), swing(s), half - 0.08); } // standing open, turned into the plot
      if (G.foot) leaf(add(G.foot, G.along, -FOOT / 2), G.along, FOOT * 0.97);
    }
  }
  put(wall, x.finish === "brick" ? 0xb57457 : x.finish === "stone" ? 0xc9b999 : 0xe6dfd1); put(cap, 0xcfcac0); put(iron, 0x2f3a36, { roughness: 0.4, metalness: 0.4 });

  // cars in most bays, so their size can be judged
  const cars = plan.bays.filter((_, i) => i % 4 !== 3), tint = [0xd9dcda, 0x3b4347, 0x8e2f2b, 0xf2f2ee, 0x4e6b86]; if (cars.length) { const shell = tint.map(() => new Mesher()), glass = new Mesher(); cars.forEach((b, i) => { const y = b.under ? base : g(b.at) + 0.36, s: P = [-b.along[1], b.along[0]]; post(shell[i % tint.length], b.at, b.along, 1.72, 4.1, y + 0.25, y + 0.88); post(glass, add(b.at, s, -0.25), b.along, 1.5, 2.2, y + 0.88, y + 1.42); post(glass, b.at, b.along, 1.6, 3.2, y + 0.02, y + 0.25); }); shell.forEach((m, i) => put(m, tint[i], { roughness: 0.35 })); put(glass, 0x20282a, { roughness: 0.2 }); }
  if (plan.trees.length) out.push(...kit.trees(plan.trees.map((at, i) => ({ at, h: 5 + ((i * 37) % 10) / 4, r: ((i * 53) % 100) / 100 }))));

  // the way to the main road, as a guide line rather than something built
  if (plan.route && plan.route.line.length > 1 && plan.route.length > 5) { const m = new Mesher(); ribbon(m, plan.route.line, 1.5, (p) => g(p) + 0.6, true, 8); const k = new THREE.Mesh(m.build(), new THREE.MeshBasicMaterial({ color: 0xe0457b, transparent: true, opacity: 0.8, ...off(12) })); k.renderOrder = 12; guides.push(k); }
  const solid = M.stilt ? [] : parts.filter((p) => !p.from), hit = h > 0 ? plan.wall : []; return { objects: out, under: plan.under ? below(plan.under, low, kit) : [], guides, blocked: (p) => solid.some((q) => inside(p, q.ring) || onRing(p, q.ring) < 0.35) || hit.some(([a, b]) => { const L = dist(a, b), d = dir(a, b), t = Math.max(0, Math.min(L, (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1])); return dist(p, add(a, d, t)) < 0.4; }) };
}

/** Each parking floor with its walls, columns, marked spaces, cars, stairs and ramp. `top` is the lowest ground on the plot. */
function below(u: Basement, top: number, kit: Kit): THREE.Object3D[][] {
  const tint = [0xd9dcda, 0x3b4347, 0x8e2f2b, 0xf2f2ee, 0x4e6b86], mk = (m: Mesher, color: number, o: THREE.MeshStandardMaterialParameters = {}) => { const k = new THREE.Mesh(m.build(), kit.mat({ color, ...o }, "under")); k.userData.tag = "design"; k.receiveShadow = true; return k; };
  return Array.from({ length: u.levels }, (_, i) => {
    const y = top - (i + 1) * u.height, wall = new Mesher(), slab = new Mesher(), line = new Mesher(), lane = new Mesher(), core = new Mesher(), shell = tint.map(() => new Mesher()), glass = new Mesher(), slope = new Mesher(), out: THREE.Object3D[] = [];
    extrude(slab, [u.ring], y - 0.3, y, 0); u.ring.forEach((a, k) => { const b = u.ring[(k + 1) % u.ring.length], L = dist(a, b); if (L > 0.1) post(wall, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dir(a, b), L, 0.25, y, y + u.height - 0.02); });
    for (const c of u.columns) post(wall, c, u.core.along, 0.45, 0.45, y, y + u.height - 0.3); post(core, u.core.at, u.core.along, u.core.w, u.core.d, y, y + u.height - 0.05);
    for (const a of u.aisles) { const L = dist(a.a, a.b), d = dir(a.a, a.b); for (let k = 2; k + 2 < L; k += 5) post(lane, add(a.a, d, k + 1), d, 2, 0.14, y, y + 0.02); }
    u.bays.forEach((b, n) => { const s: P = [-b.along[1], b.along[0]]; for (const k of [-1, 1]) post(line, add(b.at, b.along, (k * BAY[0]) / 2), b.along, 0.1, BAY[1] * 0.92, y, y + 0.02); if ((n * 7 + i * 3) % 5 === 0) return; post(shell[(n * 3 + i) % tint.length], b.at, b.along, 1.75, 4.2, y + 0.25, y + 0.9); post(glass, add(b.at, s, -0.25), b.along, 1.5, 2.2, y + 0.9, y + 1.44); post(glass, b.at, b.along, 1.6, 3.2, y + 0.02, y + 0.25); });
    if (u.ramp) { const { from, to, width, along: a } = u.ramp, e = (p: P, k: number, h: number) => slope.vert(...((v) => [v[0], h, -v[1]] as [number, number, number])(add(p, a, (k * width) / 2)), 0, 1, 0), A = e(from, -1, y + u.height), B = e(from, 1, y + u.height), C = e(to, 1, y + 0.03), D = e(to, -1, y + 0.03); slope.quad(A, B, C, D); out.push(mk(slope, 0xc98a3a, { side: THREE.DoubleSide })); }
    out.push(mk(slab, 0x8f928f), mk(wall, 0xc9cac4), mk(line, 0xf2f2ee), mk(lane, 0xe7b72e), mk(core, 0x5c7f74)); shell.forEach((m, k) => m.count && out.push(mk(m, tint[k], { roughness: 0.35 }))); if (glass.count) out.push(mk(glass, 0x20282a, { roughness: 0.2 })); return out;
  });
}
