import * as THREE from "three";
import type { P } from "../geo/geometry";
import type { SiteModel } from "../geo/site";
import type { Ground } from "./geometry";
import { Glow } from "./headlights";

/**
 * Street lights. Nobody has mapped Bengaluru's lamps, so they stand at normal spacing along every lit kind of road: this is for seeing at night, not a survey.
 * The light itself is one picture of the whole circle, seen from above. Ground, roads and walls read it, so a thousand lamps cost no more than one.
 */
export interface Lamp { at: P; /** Towards the road. */ in: P; h: number; big: boolean; /** Height of the deck it stands on. */ up?: number }
const KIND: Record<string, [gap: number, height: number, both: boolean]> = { motorway: [32, 10, true], trunk: [32, 10, true], primary: [30, 9.5, true], secondary: [30, 9, true], tertiary: [30, 8, false], unclassified: [34, 6.5, false], residential: [34, 6.5, false], living_street: [30, 6, false], unknown: [38, 6.5, false] }, MOST = 2200;

export function placeLamps(s: SiteModel, raised: { at: P; in: P; z: number }[], blocked: (p: P) => boolean): Lamp[] {
  const out: Lamp[] = [], near = new Map<string, P[]>(), key = (p: P, a = 0, b = 0) => `${Math.floor(p[0] / 14) + a},${Math.floor(p[1] / 14) + b}`, free = (p: P, d: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (near.get(key(p, a, b))?.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < d)) return false; return true; };
  for (const l of raised) { if (Math.hypot(...l.at) > s.radius - 3 || !free(l.at, 13) || out.length >= MOST / 2) continue; out.push({ at: l.at, in: l.in, h: 8, big: true, up: l.z }); const c = key(l.at), q = near.get(c); if (q) q.push(l.at); else near.set(c, [l.at]); }
  const roads = s.roads.filter((r) => r.c in KIND && !r.bridge && !r.tunnel).sort((a, b) => b.w - a.w); // big roads first: a side street does not need a lamp beside one of theirs
  for (const r of roads) { const [gap, h, both] = KIND[r.c]; let left = gap * 0.4, n = 0;
    for (let i = 0; i + 1 < r.line.length; i++) { const a = r.line[i], b = r.line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue; const d: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (; left < L; left += both ? gap / 2 : gap) { const side = n++ % 2 ? 1 : -1, o: P = [-d[1] * side, d[0] * side], k = r.w / 2 + 0.6, p: P = [a[0] + d[0] * left + o[0] * k, a[1] + d[1] * left + o[1] * k]; if (Math.hypot(...p) < s.radius - 3 && !blocked(p) && free(p, 13)) { out.push({ at: p, in: [-o[0], -o[1]], h, big: h >= 9 }); const c = key(p), l = near.get(c); if (l) l.push(p); else near.set(c, [p]); if (out.length >= MOST) return out; } } left -= L; } }
  return out;
}
/** Brightness on the ground, from above, north up. */
export function lightMap(s: SiteModel, lamps: Lamp[]): THREE.CanvasTexture {
  const N = 2048, R = s.radius, k = N / R / 2, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d")!, at = (p: P) => [(p[0] + R) * k, (R - p[1]) * k] as const; x.fillStyle = "#000"; x.fillRect(0, 0, N, N); x.globalCompositeOperation = "lighter"; x.lineCap = x.lineJoin = "round";
  const spot = (r: number, v: number) => { const q = document.createElement("canvas"), w = Math.max(2, Math.ceil(r * k * 2)); q.width = q.height = w; const y = q.getContext("2d")!, g = y.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [t, a] of [[0, 1], [0.18, 0.8], [0.42, 0.36], [0.7, 0.1], [1, 0]]) g.addColorStop(t, `rgba(${255 * v},${255 * v},${255 * v},${a})`); y.fillStyle = g; y.fillRect(0, 0, w, w); return q; }, big = spot(22, 0.44), small = spot(17, 0.58); // lamps on big roads overlap, so each gives less
  for (const l of lamps) { const q = l.big ? big : small, [u, v] = at([l.at[0] + l.in[0] * 2, l.at[1] + l.in[1] * 2]); x.drawImage(q, u - q.width / 2, v - q.height / 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
/** Posts, lit heads and their glare. Shown only while it is dark. */
export function drawLamps(lamps: Lamp[], ground: Ground, night: { value: number }): THREE.Group {
  const g = new THREE.Group(); if (!lamps.length) return g; const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.11, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x59656a, roughness: 0.6 }), lamps.length), arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.08, 0.08).translate(0.85, 0, 0), post.material, lamps.length), head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.12, 0.3), new THREE.MeshBasicMaterial({ toneMapped: false }), lamps.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), warm = new THREE.Color(0xffd9a0), white = new THREE.Color(0xfff0d6);
  lamps.forEach((l, i) => { const y = ground(l.at) + (l.up ?? 0), a = Math.atan2(l.in[1], l.in[0]); q.setFromAxisAngle(up, a); post.setMatrixAt(i, m.compose(new THREE.Vector3(l.at[0], y, -l.at[1]), q, new THREE.Vector3(1, l.h, 1))); arm.setMatrixAt(i, m.compose(new THREE.Vector3(l.at[0], y + l.h, -l.at[1]), q, one)); head.setMatrixAt(i, m.compose(new THREE.Vector3(l.at[0] + l.in[0] * 1.9, y + l.h - 0.04, -(l.at[1] + l.in[1] * 1.9)), q, one)); head.setColorAt(i, l.big ? white : warm); });
  const glare = new Glow(head, null, night).mesh; for (const o of [post, arm, head, glare]) { o.frustumCulled = false; g.add(o); } return g;
}
