import { area, type P, type Ring } from "./geo/geometry";
import { HEIGHT_SOURCE, type SiteModel } from "./geo/site";
import type { Design } from "./store";

export function save(data: Blob | string, name: string, type = "text/plain") { const b = typeof data === "string" ? new Blob([data], { type }) : data, u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
interface Extra { design: Design | null; envelope: Ring }
const f = (n: number) => n.toFixed(3);

/** AutoCAD R12 DXF in metres. Buildings are closed polylines with their height as thickness, so they open as 3D. */
export function dxf(s: SiteModel, x: Extra) {
  const o: (string | number)[] = [], w = (...a: (string | number)[]) => o.push(...a), z0 = s.elevation([0, 0]);
  const LAYERS: [string, number][] = [["BUILDINGS", 8], ["ROADS", 30], ["RAIL", 252], ["WATER", 150], ["GREEN", 94], ["DRAINS", 140], ["METRO", 200], ["FLYOVERS", 9], ["CONTOURS", 32], ["TREES", 80], ["PLOT", 1], ["PROPOSED", 6]];
  w(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, 6, 9, "$EXTMIN", 10, -s.radius, 20, -s.radius, 30, 0, 9, "$EXTMAX", 10, s.radius, 20, s.radius, 30, 100, 0, "ENDSEC", 0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LAYER", 70, LAYERS.length);
  for (const [n, c] of LAYERS) w(0, "LAYER", 2, n, 70, 0, 62, c, 6, "CONTINUOUS");
  w(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  const poly = (layer: string, pts: P[], closed: boolean, z: number, t = 0) => { w(0, "POLYLINE", 8, layer, 66, 1, 70, closed ? 1 : 0, 10, 0, 20, 0, 30, f(z)); if (t) w(39, f(t)); for (const p of pts) w(0, "VERTEX", 8, layer, 10, f(p[0]), 20, f(p[1]), 30, f(z)); w(0, "SEQEND", 8, layer); };
  for (const b of s.buildings) { const z = Math.min(...b.rings[0].map(s.elevation)) - z0; for (const r of b.rings) poly("BUILDINGS", r, true, z, b.h); }
  for (const r of s.roads) if (!r.tunnel) poly(r.c === "standard_gauge" ? "RAIL" : "ROADS", r.line, false, 0);
  for (const g of s.ground) for (const r of g.rings) poly(g.k === "water" ? "WATER" : "GREEN", r, true, 0);
  for (const d of s.drains) poly("DRAINS", d.line, false, 0); for (const d of s.decks) poly(d.k === "metro" ? "METRO" : "FLYOVERS", d.line, false, Math.max(...d.z)); for (const c of s.contours) poly("CONTOURS", c.line, false, c.e - z0);
  for (const t of s.trees) w(0, "CIRCLE", 8, "TREES", 10, f(t.at[0]), 20, f(t.at[1]), 30, f(s.elevation(t.at) - z0), 40, f(t.h * 0.32));
  if (x.design) { poly("PLOT", x.design.ring, true, 0); if (x.envelope.length) for (let i = 0; i < x.design.floors; i++) poly("PROPOSED", x.envelope, true, i * x.design.floorHeight, x.design.floorHeight); }
  w(0, "ENDSEC", 0, "EOF"); return o.join("\r\n") + "\r\n";
}
export function geojson(s: SiteModel, x: Extra) {
  const ring = (r: Ring) => [...r, r[0]].map((p) => s.frame.to(p)), F = (geometry: object, properties: object) => ({ type: "Feature", geometry, properties });
  return JSON.stringify({ type: "FeatureCollection", features: [
    ...s.buildings.map((b) => F({ type: "Polygon", coordinates: b.rings.map(ring) }, { layer: "building", name: b.name, height_m: b.h, height_source: HEIGHT_SOURCE[b.hs], use: b.use, area_m2: Math.round(area(b.rings[0])) })),
    ...s.roads.map((r) => F({ type: "LineString", coordinates: r.line.map((p) => s.frame.to(p)) }, { layer: "road", name: r.name, class: r.c, width_m: r.w })),
    ...s.ground.map((g) => F({ type: "Polygon", coordinates: g.rings.map(ring) }, { layer: g.k, name: g.name })), ...s.trees.map((t) => F({ type: "Point", coordinates: s.frame.to(t.at) }, { layer: "tree", height_m: t.h })),
    ...(x.design ? [F({ type: "Polygon", coordinates: [ring(x.design.ring)] }, { layer: "plot" })] : []), ...(x.envelope.length ? [F({ type: "Polygon", coordinates: [ring(x.envelope)] }, { layer: "proposed", floors: x.design!.floors, height_m: x.design!.floors * x.design!.floorHeight })] : [])] });
}
/** To-scale plan. One drawing unit is one metre. */
export function svg(s: SiteModel, x: Extra) {
  const R = s.radius, d = (pts: P[], c = true) => "M" + pts.map((p) => `${p[0].toFixed(2)} ${(-p[1]).toFixed(2)}`).join("L") + (c ? "Z" : ""), g = (id: string, a: string, body: string) => `<g id="${id}" ${a}>${body}</g>`, P = (v: string) => `<path d="${v}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-R - 20} ${-R - 20} ${2 * R + 40} ${2 * R + 60}" width="${2 * R + 40}mm" height="${2 * R + 60}mm"><defs><clipPath id="c"><circle r="${R}"/></clipPath></defs><rect x="${-R - 20}" y="${-R - 20}" width="100%" height="100%" fill="#fafcf8"/><g clip-path="url(#c)">${[
    g("green", 'fill="#cfe0bd"', s.ground.filter((q) => q.k !== "water").map((q) => P(q.rings.map((r) => d(r)).join(""))).join("")), g("water", 'fill="#9fc9d4"', s.ground.filter((q) => q.k === "water").map((q) => P(q.rings.map((r) => d(r)).join(""))).join("")),
    g("roads", 'fill="none" stroke="#d3d6d1" stroke-linecap="round" stroke-linejoin="round"', s.roads.filter((r) => !r.tunnel).map((r) => `<path d="${d(r.line, false)}" stroke-width="${r.w}"/>`).join("")), g("drains", 'fill="none" stroke="#1c7f9a" stroke-width="2"', s.drains.map((r) => P(d(r.line, false))).join("")),
    g("contours", 'fill="none" stroke="#b5713a" stroke-width=".4"', s.contours.map((r) => P(d(r.line, false))).join("")), g("trees", 'fill="#5f8f4b" fill-opacity=".45"', s.trees.map((t) => `<circle cx="${t.at[0].toFixed(1)}" cy="${(-t.at[1]).toFixed(1)}" r="${(t.h * 0.32).toFixed(1)}"/>`).join("")),
    g("buildings", 'fill="#3c4a43" fill-rule="evenodd"', s.buildings.map((b) => P(b.rings.map((r) => d(r)).join(""))).join("")), g("metro", 'fill="none" stroke-width="5"', s.metro.map((m) => `<path d="${d(m.line, false)}" stroke="${m.color}"${m.underground ? ' stroke-dasharray="10 6"' : ""}/>`).join("")),
    x.design ? g("plot", 'fill="#e0457b" fill-opacity=".25" stroke="#e0457b" stroke-width="1"', P(d(x.design.ring))) : "", x.envelope.length ? g("proposed", 'fill="#e0457b"', P(d(x.envelope))) : ""].join("")}</g><circle r="${R}" fill="none" stroke="#12201a" stroke-width="1"/><g transform="translate(${-R} ${R + 14})" stroke="#12201a" stroke-width="1.5" font-family="sans-serif" font-size="10"><path d="M0 0H100M0 -3V3M100 -3V3"/><text x="106" y="3.5" stroke="none" fill="#12201a">100 m</text><text x="0" y="20" stroke="none" fill="#12201a">${s.name.replace(/[<&>"]/g, " ")} · © OpenStreetMap contributors, Overture Maps</text></g></svg>`;
}
/** GLB and STL come from three.js's own exporters, using the meshes on screen. STL is Z-up, in metres. */
export async function model(kind: "glb" | "stl" | "obj") {
  const { useStudio } = await import("./store"), sc = useStudio.getState().scene; if (!sc) throw new Error("Open a site first");
  const THREE = await import("three"), root = new THREE.Group(); const was = sc.groups.buildings.position.y; if (was) throw new Error("Close the exploded view first, so the model exports in place.");
  sc.scene.traverseVisible((o) => {
    const m = o as import("three").Mesh; if (!m.isMesh || !o.userData.tag && !["transit"].some((k) => o.parent === sc.groups[k as "transit"])) return;
    const add = (g: import("three").BufferGeometry, mat: import("three").Matrix4 | null, c: import("three").Color) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", g.getAttribute("position").clone()); q.setAttribute("normal", g.getAttribute("normal").clone()); if (g.index) q.setIndex(g.index.clone()); if (mat) q.applyMatrix4(mat); const n = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })); n.name = String(o.userData.tag ?? "trim"); root.add(n); };
    const im = o as import("three").InstancedMesh, col = (m.material as import("three").MeshStandardMaterial).color; if (kind === "stl" && !["building", "land", "cut", "deck"].includes(o.userData.tag)) return; if (o.userData.tag === "green") return;
    if (im.isInstancedMesh) { if (kind !== "glb" && ["crown", "trunk"].includes(o.userData.tag)) return; if (kind === "glb") { const c = new THREE.InstancedMesh(im.geometry, new THREE.MeshStandardMaterial(o.userData.tag === "crown" ? { color: 0x6f9a52, roughness: 1, map: (m.material as import("three").MeshStandardMaterial).map, alphaTest: 0.42, side: THREE.DoubleSide } : { color: col, roughness: 1 }), im.count); c.instanceMatrix.copy(im.instanceMatrix); c.name = String(o.userData.tag); root.add(c); } else { const M = new THREE.Matrix4(); for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); add(im.geometry, M, col); } } } else add(m.geometry, null, col);
  });
  if (kind === "glb") { const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js"); return new Blob([(await new GLTFExporter().parseAsync(root, { binary: true })) as ArrayBuffer], { type: "model/gltf-binary" }); }
  if (kind === "obj") { const { OBJExporter } = await import("three/examples/jsm/exporters/OBJExporter.js"); return new Blob([new OBJExporter().parse(root)]); }
  const { STLExporter } = await import("three/examples/jsm/exporters/STLExporter.js"); root.rotation.x = Math.PI / 2; root.updateMatrixWorld(true); return new Blob([new STLExporter().parse(root, { binary: true }) as unknown as DataView<ArrayBuffer>]);
}
