import { area, type P, type Ring } from "./geo/geometry";
import { HEIGHT_SOURCE, type SiteModel } from "./geo/site";
import type { Massing } from "./geo/placement";
import type { Part } from "./geo/shapes";
import type { SitePlan } from "./geo/siteplan";
import type { Design } from "./store";

export function save(data: Blob | string, name: string, type = "text/plain") { const b = typeof data === "string" ? new Blob([data], { type }) : data, u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
interface Extra { design: Design | null; mass: Massing | null; plan: SitePlan | null }
const rise = (x: Extra, p: Part) => ({ z: (x.mass?.stilt ?? 0) + p.from * x.design!.floorHeight, h: (p.to - p.from) * x.design!.floorHeight });
const f = (n: number) => n.toFixed(3);

const bay = (b: SitePlan["bays"][number]): Ring => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([i, j]) => [b.at[0] + b.along[0] * i * 1.25 - b.along[1] * j * 2.5, b.at[1] + b.along[1] * i * 1.25 + b.along[0] * j * 2.5]);
/** AutoCAD R12 DXF in metres. Buildings are closed polylines with their height as thickness, so they open as 3D. */
export function dxf(s: SiteModel, x: Extra) {
  const o: (string | number)[] = [], w = (...a: (string | number)[]) => o.push(...a), z0 = s.elevation([0, 0]);
  const LAYERS: [string, number][] = [["BUILDINGS", 8], ["ROADS", 30], ["RAIL", 252], ["WATER", 150], ["GREEN", 94], ["DRAINS", 140], ["METRO", 200], ["FLYOVERS", 9], ["CONTOURS", 32], ["TREES", 80], ["PLOT", 1], ["PROPOSED", 6], ["BASEMENT", 5], ["PROPOSED_WALL", 7], ["PROPOSED_PAVING", 253], ["PROPOSED_ACCESS", 40], ["PROPOSED_PARKING", 5], ["PROPOSED_TREES", 82]];
  w(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, 6, 9, "$EXTMIN", 10, -s.radius, 20, -s.radius, 30, 0, 9, "$EXTMAX", 10, s.radius, 20, s.radius, 30, 100, 0, "ENDSEC", 0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LAYER", 70, LAYERS.length);
  for (const [n, c] of LAYERS) w(0, "LAYER", 2, n, 70, 0, 62, c, 6, "CONTINUOUS");
  w(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  const poly = (layer: string, pts: P[], closed: boolean, z: number, t = 0) => { w(0, "POLYLINE", 8, layer, 66, 1, 70, closed ? 1 : 0, 10, 0, 20, 0, 30, f(z)); if (t) w(39, f(t)); for (const p of pts) w(0, "VERTEX", 8, layer, 10, f(p[0]), 20, f(p[1]), 30, f(z)); w(0, "SEQEND", 8, layer); };
  for (const b of s.buildings) { const z = Math.min(...b.rings[0].map(s.elevation)) - z0; for (const r of b.rings) poly("BUILDINGS", r, true, z, b.h); }
  for (const r of s.roads) if (!r.tunnel) poly(r.c === "standard_gauge" ? "RAIL" : "ROADS", r.line, false, 0);
  for (const g of s.ground) for (const r of g.rings) poly(g.k === "water" ? "WATER" : "GREEN", r, true, 0);
  for (const d of s.drains) poly("DRAINS", d.line, false, 0); for (const d of s.decks) poly(d.k === "metro" ? "METRO" : "FLYOVERS", d.line, false, Math.max(...d.z)); for (const c of s.contours) poly("CONTOURS", c.line, false, c.e - z0);
  for (const t of s.trees) w(0, "CIRCLE", 8, "TREES", 10, f(t.at[0]), 20, f(t.at[1]), 30, f(s.elevation(t.at) - z0), 40, f(t.h * 0.32));
  if (x.plan?.under) { const u = x.plan.under; for (let i = 1; i <= u.levels; i++) poly("BASEMENT", u.ring, true, -i * u.height, u.height); }
  if (x.design) { poly("PLOT", x.design.ring, true, 0); for (const p of x.mass?.parts ?? []) for (let i = p.from; i < p.to; i++) poly("PROPOSED", p.ring, true, (x.mass?.stilt ?? 0) + i * x.design.floorHeight, x.design.floorHeight);
    const q = x.plan; if (q) { if (x.design.wallHeight) for (const [a, b] of q.wall) poly("PROPOSED_WALL", [a, b], false, 0, x.design.wallHeight); for (const r of [q.drive, q.path]) if (r) poly("PROPOSED_PAVING", r, true, 0); if (q.access) poly("PROPOSED_ACCESS", q.access.line, false, 0); for (const b of q.bays) poly("PROPOSED_PARKING", bay(b), true, 0); for (const t of q.trees) w(0, "CIRCLE", 8, "PROPOSED_TREES", 10, f(t[0]), 20, f(t[1]), 30, f(0), 40, f(2)); } }
  w(0, "ENDSEC", 0, "EOF"); return o.join("\r\n") + "\r\n";
}
export function geojson(s: SiteModel, x: Extra) {
  const ring = (r: Ring) => [...r, r[0]].map((p) => s.frame.to(p)), F = (geometry: object, properties: object) => ({ type: "Feature", geometry, properties });
  return JSON.stringify({ type: "FeatureCollection", features: [
    ...s.buildings.map((b) => F({ type: "Polygon", coordinates: b.rings.map(ring) }, { layer: "building", name: b.name, height_m: b.h, height_source: HEIGHT_SOURCE[b.hs], use: b.use, area_m2: Math.round(area(b.rings[0])) })),
    ...s.roads.map((r) => F({ type: "LineString", coordinates: r.line.map((p) => s.frame.to(p)) }, { layer: "road", name: r.name, class: r.c, width_m: r.w })),
    ...s.ground.map((g) => F({ type: "Polygon", coordinates: g.rings.map(ring) }, { layer: g.k, name: g.name })), ...s.trees.map((t) => F({ type: "Point", coordinates: s.frame.to(t.at) }, { layer: "tree", height_m: t.h })),
    ...(x.design ? [F({ type: "Polygon", coordinates: [ring(x.design.ring)] }, { layer: "plot" })] : []), ...(x.design ? (x.mass?.parts ?? []).map((p) => F({ type: "Polygon", coordinates: [ring(p.ring)] }, { layer: "proposed", floors: p.to - p.from, base_m: rise(x, p).z, height_m: rise(x, p).h })) : []), ...(x.plan?.access ? [F({ type: "LineString", coordinates: x.plan.access.line.map((p) => s.frame.to(p)) }, { layer: "proposed_access", width_m: x.plan.access.width })] : []), ...(x.plan?.gate ? [F({ type: "Point", coordinates: s.frame.to(x.plan.gate.at) }, { layer: "proposed_gate", width_m: x.plan.gate.width })] : [])] });
}
/** To-scale plan. One drawing unit is one metre. */
export function svg(s: SiteModel, x: Extra) {
  const R = s.radius, d = (pts: P[], c = true) => "M" + pts.map((p) => `${p[0].toFixed(2)} ${(-p[1]).toFixed(2)}`).join("L") + (c ? "Z" : ""), g = (id: string, a: string, body: string) => `<g id="${id}" ${a}>${body}</g>`, P = (v: string) => `<path d="${v}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-R - 20} ${-R - 20} ${2 * R + 40} ${2 * R + 60}" width="${2 * R + 40}mm" height="${2 * R + 60}mm"><defs><clipPath id="c"><circle r="${R}"/></clipPath></defs><rect x="${-R - 20}" y="${-R - 20}" width="100%" height="100%" fill="#fafcf8"/><g clip-path="url(#c)">${[
    g("green", 'fill="#cfe0bd"', s.ground.filter((q) => q.k !== "water").map((q) => P(q.rings.map((r) => d(r)).join(""))).join("")), g("water", 'fill="#9fc9d4"', s.ground.filter((q) => q.k === "water").map((q) => P(q.rings.map((r) => d(r)).join(""))).join("")),
    g("roads", 'fill="none" stroke="#d3d6d1" stroke-linecap="round" stroke-linejoin="round"', s.roads.filter((r) => !r.tunnel).map((r) => `<path d="${d(r.line, false)}" stroke-width="${r.w}"/>`).join("")), g("drains", 'fill="none" stroke="#1c7f9a" stroke-width="2"', s.drains.map((r) => P(d(r.line, false))).join("")),
    g("contours", 'fill="none" stroke="#b5713a" stroke-width=".4"', s.contours.map((r) => P(d(r.line, false))).join("")), g("trees", 'fill="#5f8f4b" fill-opacity=".45"', s.trees.map((t) => `<circle cx="${t.at[0].toFixed(1)}" cy="${(-t.at[1]).toFixed(1)}" r="${(t.h * 0.32).toFixed(1)}"/>`).join("")),
    g("buildings", 'fill="#3c4a43" fill-rule="evenodd"', s.buildings.map((b) => P(b.rings.map((r) => d(r)).join(""))).join("")), g("metro", 'fill="none" stroke-width="5"', s.metro.map((m) => `<path d="${d(m.line, false)}" stroke="${m.color}"${m.underground ? ' stroke-dasharray="10 6"' : ""}/>`).join("")),
    x.design ? g("plot", 'fill="#e0457b" fill-opacity=".25" stroke="#e0457b" stroke-width="1"', P(d(x.design.ring))) : "", x.plan ? g("access", 'fill="#b9b2a4"', [x.plan.drive, x.plan.path].map((r) => (r ? P(d(r)) : "")).join("") + (x.plan.access ? `<path d="${d(x.plan.access.line, false)}" fill="none" stroke="#8d908e" stroke-width="${x.plan.access.width}"/>` : "")) + g("parking", 'fill="none" stroke="#5f6f68" stroke-width=".2"', x.plan.bays.map((b) => P(d(bay(b)))).join("")) + (x.design?.wallHeight ? g("wall", 'fill="none" stroke="#12201a" stroke-width=".4"', x.plan.wall.map((r) => P(d(r, false))).join("")) : "") : "", x.mass?.parts.length ? g("proposed", 'fill="#e0457b" stroke="#fff" stroke-width=".15"', x.mass.parts.map((p) => P(d(p.ring))).join("")) : ""].join("")}</g><circle r="${R}" fill="none" stroke="#12201a" stroke-width="1"/><g transform="translate(${-R} ${R + 14})" stroke="#12201a" stroke-width="1.5" font-family="sans-serif" font-size="10"><path d="M0 0H100M0 -3V3M100 -3V3"/><text x="106" y="3.5" stroke="none" fill="#12201a">100 m</text><text x="0" y="20" stroke="none" fill="#12201a">${s.name.replace(/[<&>"]/g, " ")} · © OpenStreetMap contributors, Overture Maps</text></g></svg>`;
}
/** GLB and STL come from three.js's own exporters, using the meshes on screen. STL is Z-up, in metres. */
export async function model(kind: "glb" | "stl" | "obj") {
  const { useStudio } = await import("./store"), sc = useStudio.getState().scene; if (!sc) throw new Error("Open a site first");
  const THREE = await import("three"), root = new THREE.Group(); if (sc.apart) throw new Error("Close the exploded view first, so the model exports in place.");
  sc.scene.traverseVisible((o) => {
    const m = o as import("three").Mesh; if (!m.isMesh || !o.userData.tag && !["transit"].some((k) => o.parent === sc.groups[k as "transit"])) return;
    const add = (g: import("three").BufferGeometry, mat: import("three").Matrix4 | null, c: import("three").Color) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", g.getAttribute("position").clone()); q.setAttribute("normal", g.getAttribute("normal").clone()); if (g.index) q.setIndex(g.index.clone()); if (mat) q.applyMatrix4(mat); const n = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })); n.name = String(o.userData.tag ?? "trim"); root.add(n); };
    const im = o as import("three").InstancedMesh, col = (m.material as import("three").MeshStandardMaterial).color; if (kind === "stl" && !["building", "land", "cut", "deck", "design"].includes(o.userData.tag)) return; if (o.userData.tag === "green") return;
    if (im.isInstancedMesh) { if (kind !== "glb" && ["crown", "trunk"].includes(o.userData.tag)) return; if (kind === "glb") { const c = new THREE.InstancedMesh(im.geometry, new THREE.MeshStandardMaterial(o.userData.tag === "crown" ? { color: 0x6f9a52, roughness: 1, map: (m.material as import("three").MeshStandardMaterial).map, alphaTest: 0.42, side: THREE.DoubleSide } : { color: col, roughness: 1 }), im.count); c.instanceMatrix.copy(im.instanceMatrix); c.name = String(o.userData.tag); root.add(c); } else { const M = new THREE.Matrix4(); for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); add(im.geometry, M, col); } } } else add(m.geometry, null, col);
  });
  if (kind === "glb") { const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js"); return new Blob([(await new GLTFExporter().parseAsync(root, { binary: true })) as ArrayBuffer], { type: "model/gltf-binary" }); }
  if (kind === "obj") { const { OBJExporter } = await import("three/examples/jsm/exporters/OBJExporter.js"); return new Blob([new OBJExporter().parse(root)]); }
  const { STLExporter } = await import("three/examples/jsm/exporters/STLExporter.js"); root.rotation.x = Math.PI / 2; root.updateMatrixWorld(true); return new Blob([new STLExporter().parse(root, { binary: true }) as unknown as DataView<ArrayBuffer>]);
}
