import { area, bbox, centroid, dist, inset, inside, isConvex, rectangle, ringLine, ringPoly, selfIntersects, type P, type Ring } from "./geometry";
import { buildParts, SHAPES, type Form, type Part } from "./shapes";
import { DRAIN_BUFFER, DRIVE_MIN, heightLimit, LAKE_BUFFER_2014, lakeBuffer2025, METRO_CLEAR, setbacks, SOURCES, STILT, type Setbacks } from "./rules";
import type { Road, SiteModel } from "./site";

export interface Finding { level: "block" | "check" | "ok"; title: string; detail: string; source?: { title: string; url?: string } }
export interface Placement { allowed: boolean; findings: Finding[]; area: number; road: Road | null; roadGap: number }

/** Land already committed to a use that rules out private building. From mapped land use, not the master plan. */
const RESERVED: Record<string, string> = {
  park: "a park or garden", sport: "a sports or recreation ground", cemetery: "a cemetery", campus: "a school or college campus", medical: "a hospital campus",
  military: "military land", apron: "an airfield", wood: "mapped woodland", wetland: "a wetland",
};
const DRIVABLE = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "residential", "living_street", "unclassified", "service", "unknown"]);
const GAP = 0.3; // metres of tolerance for tile rounding

/** Decides whether a plot can go here. Any overlap with something that exists is a block, never a warning. */
export function checkPlot(ring: Ring, s: SiteModel): Placement {
  const f: Finding[] = [], A = area(ring), b = bbox(ring);
  const block = (title: string, detail: string, source?: Finding["source"]) => f.push({ level: "block", title, detail, source });
  const check = (title: string, detail: string, source?: Finding["source"]) => f.push({ level: "check", title, detail, source });
  const far = (ps: P[], d: number) => { const q = bbox(ps); return q[0] > b[2] + d || q[2] < b[0] - d || q[1] > b[3] + d || q[3] < b[1] - d; };

  if (selfIntersects(ring)) block("Outline crosses itself", "Redraw the corners in order around the plot.");
  if (A < 20) block("Plot is too small", "Draw at least 20 m².");
  if (ring.some((p) => Math.hypot(...p) > s.radius)) block("Outside the loaded site", "Move the plot inside the site circle, or load a larger site.");

  const hit = s.buildings.filter((x) => !far(x.rings[0], 0) && ringPoly(ring, x.rings) === 0 && overlapDepth(ring, x.rings) > GAP);
  if (hit.length) block(hit.length === 1 ? "A building is already here" : `${hit.length} buildings are already here`, hit[0].name ? `Overlaps ${hit[0].name}${hit.length > 1 ? " and others" : ""}.` : "The plot overlaps existing footprints.", { title: "OpenStreetMap, Google and Microsoft footprints via Overture Maps" });

  let road: Road | null = null, roadGap = Infinity;
  for (const r of s.roads) {
    if (r.tunnel || far(r.line, 60)) continue;
    const d = ringLine(ring, r.line) - r.w / 2, rail = r.c === "standard_gauge";
    if (!r.bridge && d < -GAP) block(rail ? "On a railway" : "On a road", rail ? "The plot overlaps railway track." : `Overlaps ${r.name ?? "a mapped " + r.c.replace("_", " ") + " road"}.`, { title: "OpenStreetMap roads via Overture Maps. Widths are typical for the road class unless mapped." });
    else if (rail && d < 30) check("Close to a railway", `${Math.max(0, d).toFixed(0)} m from track. Building near railway land needs the railway's consent; confirm the distance with South Western Railway.`);
    if (!rail && DRIVABLE.has(r.c) && !r.bridge && d < roadGap) { roadGap = d; road = r; }
  }
  for (const d of s.decks) {
    if (far(d.line, 30)) continue;
    const g = ringLine(ring, d.line) - d.w / 2;
    if (g < 0) block(d.k === "metro" ? "Under a metro viaduct" : d.k === "rail" ? "On a railway bridge" : Math.max(...d.z) < 1 ? "On a bridge" : d.fill ? "On the ramp of a bridge" : "Under a flyover", `${d.name || "An elevated structure"} passes over the plot.`);
    else if (d.k === "metro" && g < METRO_CLEAR) check("Next to the metro", `${g.toFixed(0)} m from the viaduct. Ask BMRCL what clearance and approval it needs.`);
  }
  for (const m of s.metro) if (m.underground && !far(m.line, 20) && ringLine(ring, m.line) < 20) { check("Above or beside a metro tunnel", `${m.l} Line runs underground here. Deep foundations and basements need BMRCL's agreement.`); break; }

  for (const g of s.ground) {
    if (far(g.rings[0], g.k === "water" ? 40 : 0)) continue;
    const d = ringPoly(ring, g.rings);
    if (g.k === "water") {
      const name = g.name ?? "a water body", need = lakeBuffer2025(area(g.rings[0]));
      if (d < GAP) block("On water", `The plot touches ${name}.`, SOURCES.lakeAct);
      else if (d < need) block("Inside the lake buffer", `${d.toFixed(0)} m from ${name}. Both versions of the rule rule this out: ${need} m for a lake this size, or 30 m.`, SOURCES.lakeBill);
      else if (d < LAKE_BUFFER_2014) check("Inside the 30 m lake line", `${d.toFixed(0)} m from ${name}. The 2014 Act bars building within 30 m. The 2025 amendment reduces that to ${need} m for this size. Confirm which applies.`, SOURCES.lakeAct);
    } else if (RESERVED[g.k] && d < GAP && overlapDepth(ring, g.rings) > GAP) block("Reserved land", `The plot is on ${g.name ? g.name + ", " : ""}${RESERVED[g.k]}.`, { title: "OpenStreetMap land use via Overture Maps" });
  }
  for (const d of s.drains) {
    if (far(d.line, 40)) continue;
    const g = ringLine(ring, d.line), r = DRAIN_BUFFER[d.k], nm = `${d.k} stormwater drain${d.name ? " " + d.name : ""}`;
    if (g < r.now) block("Inside the drain buffer", `${g.toFixed(0)} m from a ${nm}. The reduced buffer is ${r.now} m.`, SOURCES.drains);
    else if (g < r.before) check("Near a stormwater drain", `${g.toFixed(0)} m from a ${nm}. The earlier buffer was ${r.before} m; confirm on the ward drain map.`, SOURCES.drains);
  }
  for (const l of s.lostLakes) if (ringPoly(ring, l.rings) === 0) { check("On a former lakebed", `${l.name && l.name !== "Unknown" ? l.name : "A lake"} was mapped here${l.year ? " in " + l.year : ""}. Expect waterlogging and check the land's revenue classification.`, { title: "MOD Foundation, Building a Resilient Bengaluru" }); break; }
  if (!road || roadGap > 12) check("No road beside the plot", road ? `The nearest mapped road is ${roadGap.toFixed(0)} m away.` : "No mapped road was found nearby.");

  const seen = new Set<string>(), findings = f.filter((x) => !seen.has(x.title) && !!seen.add(x.title)).sort((a, z) => (a.level === "block" ? 0 : 1) - (z.level === "block" ? 0 : 1));
  const allowed = !findings.some((x) => x.level === "block");
  if (allowed) findings.unshift({ level: "ok", title: "Nothing mapped is in the way", detail: "No building, road, water, drain buffer or reserved land overlaps this plot. Ownership and zoning are not checked: verify them on Bhoomi, Kaveri and with the planning authority." });
  return { allowed, findings, area: A, road: roadGap < 60 ? road : null, roadGap };
}

/** Rough depth of overlap, so footprints that merely share an edge do not count as a clash. */
function overlapDepth(ring: Ring, poly: Ring[]) {
  const edge = (p: P, r: Ring) => ringLineDistance(p, r); let m = 0;
  for (const p of poly[0]) if (inside(p, ring)) m = Math.max(m, edge(p, ring));
  for (const p of ring) if (inside(p, poly[0]) && !poly.slice(1).some((h) => inside(p, h))) m = Math.max(m, edge(p, poly[0]));
  // Crossing shapes can overlap with no corner inside the other: sample midpoints too.
  for (const [a, b] of [[ring, poly[0]], [poly[0], ring]] as const) a.forEach((p, i) => { const q = a[(i + 1) % a.length]; for (const t of [0.25, 0.5, 0.75]) { const c: P = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; if (inside(c, b)) m = Math.max(m, edge(c, b)); } });
  if (inside(centroid(ring), poly[0]) && !poly.slice(1).some((h) => inside(centroid(ring), h))) m = Math.max(m, 1);
  return m;
}
const ringLineDistance = (p: P, r: Ring) => { let m = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); m = Math.min(m, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } return m; };

export interface Massing { setbacks: Setbacks; /** Where building is possible. */ envelope: Ring; /** What is built there. */ parts: Part[]; /** Height of the open floor below, or 0. */ stilt: number; footprint: number; coverage: number; builtUp: number; far: number; farLimit: number; height: number; limit: ReturnType<typeof heightLimit>; frontEdge: number; problems: string[] }

/** The road-facing edge is the one nearest the closest road. */
export function frontEdge(ring: Ring, road: Road | null) {
  if (!road) return 0;
  let best = 0, m = Infinity;
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let d = Infinity; for (let j = 0; j + 1 < road.line.length; j++) d = Math.min(d, ringLineDistance(mid, [road.line[j], road.line[j + 1]])); if (d < m - 0.01) { m = d; best = i; } });
  return best;
}
export function massing(ring: Ring, road: Road | null, o: { floors: number; floorHeight: number; roadWidth: number; far: number; stilt?: boolean; gateWidth?: number } & Partial<Form>): Massing {
  const n = ring.length, A = area(ring), F = frontEdge(ring, road), w = dist(ring[F], ring[(F + 1) % n]), sb = setbacks(A, w, A / w), problems: string[] = [];
  // Classify each edge by its direction relative to the front edge.
  const dir = (i: number): P => { const a = ring[i], b = ring[(i + 1) % n], L = dist(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, d0 = dir(F);
  const ds = ring.map((_, i) => { if (i === F) return sb.front; const d = dir(i), c = d[0] * d0[0] + d[1] * d0[1]; return c < -0.7 ? sb.rear : (i - F + n) % n <= n / 2 ? sb.right : sb.left; });
  if (!isConvex(ring)) problems.push("Setbacks are only worked out for plots without inward corners.");
  const envelope = isConvex(ring) ? inset(ring, ds) : [], stilt = o.stilt ? STILT : 0, form = (floors: number): Part[] => buildParts(envelope, ring[F], ring[(F + 1) % n], { shape: o.shape ?? "block", size: o.size ?? 1, wing: o.wing ?? 0.32, turn: o.turn ?? 0, across: o.across, deep: o.deep, gap: o.gap, floors }), floorArea = (q: Part[]) => q.reduce((a, p) => a + area(p.ring) * (p.to - p.from), 0), parts = form(o.floors), fp = parts.filter((p) => !p.from).reduce((a, p) => a + area(p.ring), 0);
  if (!envelope.length && isConvex(ring)) problems.push("The setbacks leave no room to build.");
  if (envelope.length && !parts.length) problems.push("The blocks do not fit between these gaps. Use fewer of them, a smaller gap or a bigger plot.");
  const height = o.floors * o.floorHeight + stilt, builtUp = floorArea(parts), far = builtUp / A, limit = heightLimit(A, o.roadWidth, stilt), counted = height - (limit && !limit.counts ? stilt : 0);
  if (fp && SHAPES[o.shape ?? "block"].wings) { const thin = Math.min(...parts.map((p) => { const b = p.ring.map((a, i) => dist(a, p.ring[(i + 1) % p.ring.length])); return Math.min(...b.filter((x) => x > 0.3)); })); if (thin < 3) problems.push(`The narrowest wing is ${thin.toFixed(1)} m, too thin for a room. Make the wings thicker or choose another shape.`); }
  if ((o.gateWidth ?? DRIVE_MIN) < DRIVE_MIN) problems.push(`The driveway is ${o.gateWidth!.toFixed(1)} m wide. The rule is at least ${DRIVE_MIN} m.`);
  if (far > o.far + 0.005) problems.push(`Floor area ratio is ${far.toFixed(2)}, above the ${o.far.toFixed(2)} you entered. ${((k) => { while (k > 0 && floorArea(form(k)) / A > o.far + 0.005) k--; return k ? `Reduce floors to ${k}.` : "Even one floor of this shape is too much: make it smaller."; })(o.floors - 1)}`);
  if (limit && counted > limit.m + 0.01) problems.push(`Height is ${counted.toFixed(1)} m, above ${limit.m} m. ${limit.why}.`);
  return { setbacks: sb, envelope, parts, stilt, footprint: fp, coverage: fp / A, builtUp, far, farLimit: o.far, height, limit, frontEdge: F, problems };
}

/** Looks for a rectangle of this size on open ground, squared up to the nearest road. Closest to `near` wins. */
export function findPlot(s: SiteModel, w: number, d: number, near: P = [0, 0]): Ring | null {
  const mapped = search(s, w, d, near, openSpots(s, w, d)); if (mapped) return mapped;
  // Open ground is only mapped inside the city corporation, so look along every street as well.
  const g: P[] = [], step = Math.max(8, Math.min(w, d) / 2); for (let x = -s.radius; x < s.radius; x += step) for (let y = -s.radius; y < s.radius; y += step) if (Math.hypot(x, y) < s.radius - Math.min(w, d) / 2) g.push([x, y]); return search(s, w, d, near, g);
}
function openSpots(s: SiteModel, w: number, d: number) {
  const spots: P[] = [];
  for (const o of s.open) {
    if (o.area < w * d * 0.9) continue;
    const b = bbox(o.rings[0]), step = Math.max(4, Math.min(w, d) / 2);
    for (let x = b[0] + step / 2; x < b[2]; x += step) for (let y = b[1] + step / 2; y < b[3]; y += step) { const p: P = [x, y]; if (Math.hypot(x, y) < s.radius && inside(p, o.rings[0])) spots.push(p); }
  }
  return spots;
}
function search(s: SiteModel, w: number, d: number, near: P, spots: P[]): Ring | null {
  spots.sort((a, b) => dist(a, near) - dist(b, near)); const streets = s.roads.filter((r) => DRIVABLE.has(r.c)).map((r) => ({ r, b: bbox(r.line) })), tried = new Set<string>(), reach = 45 + d / 2; let checks = 0;
  for (const p of spots.slice(0, 2500)) {
    let m = Infinity, ang = 0, at: P = p, wide = 0;
    for (const { r, b: x } of streets) { if (x[0] > p[0] + reach || x[2] < p[0] - reach || x[1] > p[1] + reach || x[3] < p[1] - reach) continue; for (let i = 0; i + 1 < r.line.length; i++) { const a = r.line[i], b = r.line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), q: P = [a[0] + dx * t, a[1] + dy * t], g = dist(p, q); if (g < m) { m = g; at = q; wide = r.w; ang = Math.atan2(dy, dx); } } }
    if (m > reach) continue;
    // a big plot is moved so its front edge meets the road; a small one may also stand where the open ground is
    const k = (wide / 2 + 1.5 + d / 2) / (m || 1), front: P = [at[0] + (p[0] - at[0]) * k, at[1] + (p[1] - at[1]) * k];
    for (const c of m < 45 ? [p, front] : [front]) { const key = `${Math.round(c[0] / 3)},${Math.round(c[1] / 3)}`; if (tried.has(key) || Math.hypot(...c) + Math.min(w, d) / 2 > s.radius) continue; tried.add(key); if (++checks > 2500) return null; const ring = rectangle(c, w, d, ang); if (checkPlot(ring, s).allowed) return ring; }
  }
  return null;
}
