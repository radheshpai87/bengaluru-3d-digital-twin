"""Build elevated decks (metro viaducts, flyovers) with a height profile along each one.

OSM says which ways are bridges and how they stack (layer), not how high they are. So:
  - a deck climbs from each place it meets the ground at a fixed grade,
  - until it reaches the clearance normal for its layer.
Alignment and stacking are mapped; heights are modelled. Piers are mapped where OSM has
them (Overture bridge_support) and otherwise spaced under the deck and flagged `gen`.
"""
import heapq, json, math
from collections import defaultdict
import duckdb, numpy as np, shapely
from pyproj import Transformer
from config import RAW, UTM

F = Transformer.from_crs("EPSG:4326", UTM, always_xy=True); B = Transformer.from_crs(UTM, "EPSG:4326", always_xy=True)
metro = json.loads((RAW / "osm_metro.json").read_text())["elements"]
roads = json.loads((RAW / "osm_bridges.json").read_text())["elements"]
COL = {"Purple": "#8e24aa", "Green": "#00965e", "Yellow": "#f5b700", "Pink": "#ec4899", "Blue": "#2563eb", "Orange": "#f97316"}
line_of = {}
for r in metro:
    if r["type"] == "relation":
        for m in r["members"]:
            if m["type"] == "way": line_of.setdefault(m["ref"], r["tags"].get("ref"))

def metro_line(w):
    t = w["tags"]; nm = (t.get("name") or "").lower()
    if w["id"] in line_of: return line_of[w["id"]]
    for k in COL:
        if k.lower() in nm or k.lower() == (t.get("colour") or "").lower(): return k
    if "phase 2a" in nm or "phase 2b" in nm: return "Blue"
    if any(s in nm for s in ("reach 1", "reach 2", "ug1")): return "Purple"
    if any(s in nm for s in ("reach 3", "reach 4", "ug2")): return "Green"

# OSM tags finished track as a running line before it opens. Checked 8 December 2026:
# Blue is not open, and Pink runs only on its elevated section (since 14 November 2026). Review when a section opens.
NOT_OPEN = lambda line, underground: line == "Blue" or (line == "Pink" and underground)
WIDTH = {"motorway": 12, "trunk": 11, "primary": 10, "secondary": 9, "tertiary": 7.5, "residential": 6, "footway": 3}
LANE = 3.5
ways, rails = [], []
for w in metro:
    if w["type"] != "way" or "railway" not in w["tags"]: continue
    t = w["tags"]; ln = metro_line(w); yard = t.get("service") in ("yard", "siding")
    building = 2 if t["railway"] == "proposed" else int(t["railway"] == "construction" or t.get("construction") == "subway")
    building = building or int(NOT_OPEN(ln, t.get("tunnel") == "yes"))
    pts = [(p["lon"], p["lat"]) for p in w["geometry"]]
    if ln and not yard and t.get("service") != "crossover":
        rails.append(dict(line=ln, color=COL.get(ln, "#888"), underground=int(t.get("tunnel") == "yes"), building=int(building), pts=pts))
    if t.get("bridge") not in (None, "no") and not yard and building < 2:
        ways.append(dict(kind="metro", name=f"Namma Metro {ln} Line" if ln else "Namma Metro", color=COL.get(ln, "#9ca3af"), w=5.2, grade=.035,
                         target=10.5 + 4 * (min(int(t.get("layer", 1)), 3) - 1), nodes=w["nodes"], pts=pts, building=int(building)))
for w in roads:
    t = w["tags"]; hw = t["highway"].replace("_link", "")
    if t.get("bridge") in ("no", "boardwalk", "low_water_crossing", "covered") or hw in ("steps", "track", "path", "construction", "proposed"): continue
    try: wid = float(t["width"])
    except Exception:
        try: wid = int(t["lanes"]) * LANE + 1.5
        except Exception: wid = WIDTH.get(hw, 6) * (.6 if "_link" in t["highway"] else 1)
    ly = max(1, min(int(t.get("layer", 1) or 1), 3))
    ways.append(dict(kind="foot" if hw in ("footway", "pedestrian", "cycleway") else "road", name=t.get("name") or t.get("bridge:name") or "", color="#9aa3ad",
                     w=wid, grade=.055 if hw != "footway" else .6, target=6.8 * ly, nodes=w["nodes"], pts=[(p["lon"], p["lat"]) for p in w["geometry"]], building=0))

# Height at each node = min(target, grade * distance to the nearest ground end).
feats, piers = [], []
for kind in ("metro", "road", "foot"):
    W = [w for w in ways if w["kind"] == kind]; adj = defaultdict(list); deg = defaultdict(int); cap = {}
    for w in W:
        w["xy"] = np.column_stack(F.transform(*np.array(w["pts"]).T)); seg = np.hypot(*np.diff(w["xy"], axis=0).T)
        w["s"] = np.r_[0, np.cumsum(seg)]
        for i, L in enumerate(seg): a, b = w["nodes"][i], w["nodes"][i+1]; adj[a].append((b, L, w["grade"])); adj[b].append((a, L, w["grade"]))
        deg[w["nodes"][0]] += 1; deg[w["nodes"][-1]] += 1
        for k in w["nodes"]: cap[k] = max(cap.get(k, 0), w["target"])
    inner = {k for w in W for k in w["nodes"][1:-1]}
    ht = {k: 0.4 for k in cap if deg[k] == 1 and k not in inner}
    pq = [(v, k) for k, v in ht.items()]; heapq.heapify(pq)
    while pq:
        v, k = heapq.heappop(pq)
        if v > ht.get(k, 1e9): continue
        for b, L, g in adj[k]:
            nv = v + g * L
            if nv < ht.get(b, 1e9): ht[b] = nv; heapq.heappush(pq, (nv, b))
    for w in W:
        zn = np.array([min(ht.get(k, 1e9), cap[k]) for k in w["nodes"]]); L = w["s"][-1]
        if L < 12: continue
        n = max(2, int(math.ceil(L / 12)) + 1); s = np.linspace(0, L, n)
        x, y = np.interp(s, w["s"], w["xy"][:, 0]), np.interp(s, w["s"], w["xy"][:, 1])
        # climb from both ends, so a single long way still rises between its nodes
        z = np.minimum.reduce([zn[0] + w["grade"] * s, zn[-1] + w["grade"] * (L - s), np.full(n, w["target"])])
        if z.max() < 2.2: continue
        for a in range(0, n - 1, 10):
            b = min(n, a + 11)
            if b - a < 2: continue
            lon, lat = B.transform(x[a:b], y[a:b])
            feats.append(dict(kind=kind, name=w["name"], color=w["color"], w=round(w["w"], 1), building=w["building"],
                              z=",".join(str(int(round(v * 10))) for v in z[a:b]), geom=shapely.LineString(np.column_stack([lon, lat])), xy=np.column_stack([x[a:b], y[a:b], z[a:b]])))

con = duckdb.connect()
sup = shapely.centroid(shapely.from_wkb(np.array([bytes(r[0]) for r in con.execute(f"select wkb from '{RAW}/infrastructure.parquet' where class in ('bridge_support','pier')").fetchall()], dtype=object)))
sup = shapely.points(np.column_stack(F.transform(shapely.get_x(sup), shapely.get_y(sup)))); st = shapely.STRtree(sup)
used, made = set(), []
for f in feats:
    if f["kind"] == "foot": continue
    xy = f["xy"]; ln = shapely.LineString(xy[:, :2]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(xy[:, :2], axis=0).T))]
    at = lambda d: float(np.interp(d, s, xy[:, 2]))
    for i in st.query(ln, predicate="dwithin", distance=max(5, f["w"] / 2 + 1)):
        z = at(ln.project(sup[i]))
        if i not in used and z > 3: used.add(i); piers.append(dict(h=z - 1.6, gen=0, metro=int(f["kind"] == "metro"), p=(sup[i].x, sup[i].y)))
    for d in np.arange(14, s[-1], 28):
        z = at(d); p = ln.interpolate(d)
        if z > 4.5: made.append(dict(h=z - 1.6, gen=1, metro=int(f["kind"] == "metro"), p=(p.x, p.y)))
real = shapely.STRtree(shapely.points([q["p"] for q in piers])) if piers else None
kept = {}
for q in made:
    if real is not None and len(real.query(shapely.Point(q["p"]), predicate="dwithin", distance=45)): continue
    kept.setdefault((round(q["p"][0] / 11), round(q["p"][1] / 11)), q)  # twin tracks share a pier
piers += kept.values()

import pyarrow as pa, pyarrow.parquet as pq2  # noqa: E402
w = lambda g: pa.array([shapely.to_wkb(x) for x in g], pa.binary())
pq2.write_table(pa.table({**{k: [f[k] for f in feats] for k in ("kind", "name", "color", "w", "building", "z")}, "wkb": w([f["geom"] for f in feats])}), RAW / "decks.parquet")
pq2.write_table(pa.table({**{k: [float(q[k]) if k == "h" else q[k] for q in piers] for k in ("h", "gen", "metro")}, "wkb": w([shapely.Point(B.transform(*q["p"])) for q in piers])}), RAW / "piers.parquet")
pq2.write_table(pa.table({**{k: [r[k] for r in rails] for k in ("line", "color", "underground", "building")}, "wkb": w([shapely.LineString(r["pts"]) for r in rails])}), RAW / "metro_lines.parquet")
# the city map cannot raise lines, so also write each deck as short raised quads and each pier as a hexagon
q_g, q_c, q_b, q_t = [], [], [], []
for f in feats:
    xy = f["xy"]; d = np.gradient(xy[:, :2], axis=0); d /= np.maximum(1e-6, np.hypot(*d.T))[:, None]; nrm = np.column_stack([-d[:, 1], d[:, 0]]) * f["w"] / 2; th = 1.9 if f["kind"] == "metro" else 1.4
    for i in range(len(xy) - 1):
        c = np.array([xy[i, :2] + nrm[i], xy[i+1, :2] + nrm[i+1], xy[i+1, :2] - nrm[i+1], xy[i, :2] - nrm[i]]); z = (xy[i, 2] + xy[i+1, 2]) / 2
        q_g.append(shapely.MultiPoint(np.column_stack(B.transform(*c.T))).convex_hull); q_c.append(f["color"] if f["kind"] == "metro" else ""); q_b.append(max(0.0, z - th)); q_t.append(float(z))
hx = np.array([(math.cos(a), math.sin(a)) for a in np.arange(6) * math.pi / 3]) * 1.1
for q in piers: q_g.append(shapely.Polygon(np.column_stack(B.transform(*(hx + q["p"]).T)))); q_c.append(""); q_b.append(0.0); q_t.append(float(q["h"]))
pq2.write_table(pa.table({"c": q_c, "b": q_b, "t": q_t, "wkb": w(q_g)}), RAW / "deckx.parquet")
sts = {}
for e in metro:
    if e["type"] == "node" and e["tags"].get("station") == "subway" and e["tags"].get("railway") in ("station", "construction", "stop") and e["tags"].get("name"):
        sts.setdefault(e["tags"]["name"], e)
pq2.write_table(pa.table({"name": list(sts), "name_kn": [e["tags"].get("name:kn") for e in sts.values()], "wkb": w([shapely.Point(e["lon"], e["lat"]) for e in sts.values()])}), RAW / "metro_stations.parquet")
from collections import Counter
print(Counter(f["kind"] for f in feats), "piers mapped", sum(1 - q["gen"] for q in piers), "generated", sum(q["gen"] for q in piers), Counter(r["line"] for r in rails), "stations", len(sts))
