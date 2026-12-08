"""Build elevated decks (metro viaducts, flyovers) with a height profile along each one.

OSM says which ways are bridges and how they stack (layer), not how high they are. So:
  - a deck climbs from each place it meets the ground at a fixed grade,
  - until it reaches the clearance normal for its layer,
  - and where the mapped bridge is too short to climb that high before it crosses a road or railway,
    the road leading up to it climbs first, on a solid bank (`fill`).
Alignment and stacking are mapped; heights are modelled. Piers are mapped where OSM has
them (Overture bridge_support) and otherwise spaced under the deck and flagged `gen`.
"""
import heapq, json, math
from collections import defaultdict
import duckdb, numpy as np, shapely, shapely.ops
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
                     w=wid, hw=hw, grade=.055 if hw != "footway" else .6, target=6.8 * ly, nodes=w["nodes"], pts=[(p["lon"], p["lat"]) for p in w["geometry"]], building=0))

# What runs along the ground: every drivable road and railway, without the stretches that are themselves bridges or tunnels.
con = duckdb.connect(); BIG = {"motorway", "trunk", "primary", "secondary", "standard_gauge"}; gl, gi, high, hi, railways = [], [], [], [], []
bt = shapely.STRtree([shapely.LineString(np.column_stack(F.transform(*np.array(w["pts"]).T))) for w in ways if w["kind"] == "road"])
for cl, nm, wkb, lv in con.execute(f"""SELECT class, coalesce(name,''), wkb, level_rules FROM '{RAW}/segments.parquet' WHERE subtype IN ('road','rail')
  AND class NOT IN ('subway','footway','path','steps','cycleway','track','pedestrian','bridleway','service','unknown')""").fetchall():
    keep = [(0, 1)]
    for q in lv or []:
        a, b = q["between"] or (0, 1); a = a or 0; b = 1 if b is None else b
        if q["value"]: keep = [v for s, e in keep for v in ((s, min(e, a)), (max(s, b), e)) if v[1] - v[0] > 1e-6]
    ln = shapely.LineString(np.column_stack(F.transform(*shapely.get_coordinates(shapely.from_wkb(bytes(wkb))).T)))
    c = shapely.get_coordinates(ln); f = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; to = lambda v: int(np.abs(f - v * f[-1]).argmin())
    if keep != [(0, 1)]:  # cut at the mapped point next to where the bridge begins, so both share it
        for a, b in keep:
            if to(b) > to(a): gl.append(shapely.LineString(c[to(a):to(b)+1])); gi.append((cl, nm.lower()))
        for q in lv:  # raised, but not a bridge: a road on a bank
            if q["value"] > 0 and cl == "standard_gauge": lo, up = q["between"] or (0, 1); railways.append(c[to(lo or 0):to(1 if up is None else up) + 1])
            elif q["value"] > 0:
                for a, b in zip(c[:-1], c[1:]):
                    m = shapely.Point((a + b) / 2); v = float(ln.project(m)) / f[-1]; lo, up = q["between"] or (0, 1)
                    if (lo or 0) <= v <= (1 if up is None else up) and not len(bt.query(m, predicate="dwithin", distance=1.5)): high.append(shapely.LineString([a, b])); hi.append((cl, nm.lower()))
        continue
    gl.append(ln); gi.append((cl, nm.lower()))
gt = shapely.STRtree(gl); nl, ni = gl + high, gi + hi; nt = shapely.STRtree(nl); print(len(gl), "roads and tracks on the ground", flush=True)
NEED, UP = 6.3, .05  # road surface over another road or track, and the slope of the bank leading up to it
unit = lambda v: v / max(1e-9, math.hypot(*v))
def near_nodes(W, adj, src):
    d = {src: 0}; pq = [(0, src)]
    while pq:
        v, k = heapq.heappop(pq)
        if v > d[k] or v > 130: continue
        for b, L, _ in adj[k]:
            if v + L < d.get(b, 1e9): d[b] = v + L; heapq.heappush(pq, (v + L, b))
    return d
def raise_ends(W, adj, ends, ht):
    """Height each ground end must already have, so that the deck clears what it crosses."""
    on = defaultdict(list)
    for w in W:
        for k in w["nodes"]: on[k].append(w)
    hits = []  # (way, distance along it, is it a main road or track)
    for w in W:
        ln = shapely.LineString(w["xy"]); w["hit"] = []
        for i in gt.query(ln, predicate="crosses"):
            if "underpass" in gi[i][1] or "subway" in gi[i][1]: continue  # the other road dips instead
            for q in shapely.get_parts(ln.intersection(gl[i])):
                if q.geom_type == "Point": w["hit"].append((ln.project(q), gi[i][0] in BIG))
    part = {}; n = 0  # joined-up pieces
    for k0 in adj:
        if k0 in part: continue
        st = [k0]; part[k0] = n
        while st:
            for b, _, _ in adj[st.pop()]:
                if b not in part: part[b] = n; st.append(b)
        n += 1
    full = defaultdict(float)
    for w in W: full[part[w["nodes"][0]]] = max(full[part[w["nodes"][0]]], max(min(ht.get(k, 1e9), w["target"]) for k in w["nodes"]), max((min(min(ht.get(w["nodes"][0], 1e9), 1e9) + w["grade"] * h, min(ht.get(w["nodes"][-1], 1e9), 1e9) + w["grade"] * (w["s"][-1] - h)) for h, _ in w["hit"]), default=0))
    out = {}
    for e in ends:
        d = near_nodes(W, adj, e); up = 0; ws = {id(w): w for k in d for w in on[k]}.values()
        for w in ws:
            for h, big in w["hit"]:
                i = int(np.searchsorted(w["s"], h)); i = max(1, min(len(w["s"]) - 1, i)); a = d.get(w["nodes"][i-1], 1e9) + h - w["s"][i-1]; b = d.get(w["nodes"][i], 1e9) + w["s"][i] - h; dist = min(a, b)
                if dist < 7 or .4 + w["grade"] * dist > 5: continue  # it only touches at the foot, or is high enough already
                if full[part[e]] > 5.5 and not (big and dist > 25): continue  # a full flyover: a lane drawn under the foot of its ramp is not what it was built to cross
                up = max(up, NEED - w["grade"] * dist)
        if up > 1: out[e] = up
    return out
key = lambda q: (round(q[0] * 2), round(q[1] * 2))
def banks(raised, at, nodes):
    """The roads that lead up to raised ends, with their heights, until they are back on the ground. Where two climb to the same spot, the higher one counts.
    Also says which other bridge ends they run into, and how high, and which ends no road leads up to."""
    g, pos, got = defaultdict(list), {}, set(); pq, best, first = [], {}, {}; order = 0
    for e, (z0, way) in raised.items():
        for i in nt.query(shapely.Point(at[e]).buffer(z0 / UP + 30)):
            if i in got or ni[i][0] == "standard_gauge": continue
            got.add(i); c = shapely.get_coordinates(nl[i]); ks = [key(q) for q in c]
            for a, b, A, C in zip(ks, ks[1:], c, c[1:]):
                pos[a], pos[b] = A, C
                if a != b: L = math.hypot(*(C - A)); g[a].append((b, L, i)); g[b].append((a, L, i))
    tree = shapely.STRtree(shapely.points(list(pos.values()))); names = list(pos)
    for e, (z0, way) in raised.items():
        i = tree.nearest(shapely.Point(at[e])); k = names[i]
        if math.hypot(*(pos[k] - at[e])) > 4: continue
        pos[k] = at[e]; first[e] = order
        a, b = (0, 1) if way["nodes"][0] == e else (-1, -2); best[k] = max(best.get(k, 0), z0); heapq.heappush(pq, (-z0, order, k, tuple(unit(way["xy"][a] - way["xy"][b])), way["w"], way)); order += 1
    out, seen, met, led = [], set(), {}, set()
    while pq:
        z, no, k, d, wd, way = heapq.heappop(pq); z = -z
        if k in nodes: met[nodes[k]] = max(met.get(nodes[k], 0), z)
        for b, L, i in g[k]:
            v = unit(pos[b] - pos[k]); t = (min(k, b), max(k, b), i)
            if v @ np.array(d) < .25: continue
            if t in seen: led.add(no); continue
            seen.add(t); led.add(no); nz = z - UP * L; w2 = wd if ni[i][0] in BIG or ni[i][0] == way["hw"] else min(wd, 7.0); A, C = pos[k], pos[b]; low = best.get(b, 0)
            if nz <= max(.4, low):  # back on the ground, or a road already climbing from the other side
                if low > nz and low > .4: out.append((A, C, z, low, w2, way["name"]))
                else: out.append((A, A + (C - A) * max(.05, (z - .4) / (UP * L)), z, .4, w2, way["name"]))
                continue
            best[b] = nz; out.append((A, C, z, nz, w2, way["name"])); order += 1; heapq.heappush(pq, (-nz, order, b, tuple(v), w2, way))
    return out, met, {e for e in raised if first.get(e, -1) not in led}

# Height at each node = min(target, grade * distance to the nearest ground end).
feats, piers, small = [], [], 0
for kind in ("metro", "road", "foot"):
    W = [w for w in ways if w["kind"] == kind]; adj = defaultdict(list); deg = defaultdict(int); cap = {}
    for w in W:
        w["xy"] = np.column_stack(F.transform(*np.array(w["pts"]).T)); seg = np.hypot(*np.diff(w["xy"], axis=0).T)
        w["s"] = np.r_[0, np.cumsum(seg)]
        for i, L in enumerate(seg): a, b = w["nodes"][i], w["nodes"][i+1]; adj[a].append((b, L, w["grade"])); adj[b].append((a, L, w["grade"]))
        deg[w["nodes"][0]] += 1; deg[w["nodes"][-1]] += 1
        for k in w["nodes"]: cap[k] = max(cap.get(k, 0), w["target"])
    inner = {k for w in W for k in w["nodes"][1:-1]}
    ends = [k for k in cap if deg[k] == 1 and k not in inner]
    def climb(start):
        ht = dict(start); pq = [(v, k) for k, v in ht.items()]; heapq.heapify(pq)
        while pq:
            v, k = heapq.heappop(pq)
            if v > ht.get(k, 1e9): continue
            for b, L, g in adj[k]:
                nv = v + g * L
                if nv < ht.get(b, 1e9): ht[b] = nv; heapq.heappush(pq, (nv, b))
        return ht
    ht = climb({k: 0.4 for k in ends}); lift = raise_ends(W, adj, ends, ht) if kind == "road" else {}
    if lift:
        by = {k: w for w in W for k in (w["nodes"][0], w["nodes"][-1])}; at = {k: q for w in W for k, q in zip(w["nodes"], w["xy"])}; spot = {key(at[k]): k for k in ends}
        flat = set()
        for _ in range(12):
            ht = climb({k: lift.get(k, 0.4) for k in ends}); made_up, met, alone = banks({k: (ht[k], by[k]) for k in lift}, at, spot); more = {k: z for k, z in met.items() if z > max(ht[k], 1) + .05 and k not in flat}
            if not more and not alone: break
            lift.update(more)  # a bank can run straight into the next bridge, which then starts higher too
            for k in alone: flat.add(k); lift.pop(k, None)  # it ends at a cross street: here the road is level and what it crosses lies lower
        print(len(flat), "ends stay level,", end=" ")
        print(len(lift), "bridge ends raised,", len(made_up), "pieces of road climb to them", flush=True)
        for A, C, za, zb, wd, nm in made_up:
            xy, z = (A, C), (za, zb)
            n = max(2, int(math.ceil(math.hypot(*(xy[1] - xy[0])) / 12)) + 1); t = np.linspace(0, 1, n)[:, None]; q = xy[0] + (xy[1] - xy[0]) * t; zz = z[0] + (z[1] - z[0]) * t[:, 0]; lon, lat = B.transform(*q.T)
            feats.append(dict(kind="road", name=nm, color="#9aa3ad", w=round(wd, 1), building=0, fill=1, z=",".join(str(int(round(v * 10))) for v in zz), geom=shapely.LineString(np.column_stack([lon, lat])), xy=np.column_stack([q, zz])))
    # where the mapped level changes, the higher part slopes down to the lower one: no steps
    pq = [(-v, k) for k, v in cap.items()]; heapq.heapify(pq)
    while pq:
        v, k = heapq.heappop(pq)
        if -v < cap[k]: continue
        for b, L, g in adj[k]:
            if -v - g * L > cap[b]: cap[b] = -v - g * L; heapq.heappush(pq, (v + g * L, b))
    joined = {}  # pieces that meet, so that a short or low one is only left out when all of it is
    for k0 in adj:
        if k0 in joined: continue
        st = [k0]; joined[k0] = k0
        while st:
            for b, _, _ in adj[st.pop()]:
                if b not in joined: joined[b] = k0; st.append(b)
    tall, long = defaultdict(float), defaultdict(float)
    for w in W:
        c = joined[w["nodes"][0]]; L = w["s"][-1]; a, b = (min(ht.get(k, 1e9), cap[k]) for k in (w["nodes"][0], w["nodes"][-1])); long[c] += L; tall[c] = max(tall[c], a, b, min(w["target"], (a + b + w["grade"] * L) / 2))
    top = lambda w, s: np.minimum.reduce([min(ht.get(w["nodes"][0], 1e9), cap[w["nodes"][0]]) + w["grade"] * s, min(ht.get(w["nodes"][-1], 1e9), cap[w["nodes"][-1]]) + w["grade"] * (w["s"][-1] - s), np.maximum.reduce([np.full_like(s, w["target"]), cap[w["nodes"][0]] - w["grade"] * s, cap[w["nodes"][-1]] - w["grade"] * (w["s"][-1] - s)])])
    through = {}
    for w in W:
        for i in range(1, len(w["nodes"]) - 1):
            if deg.get(w["nodes"][i]): through[w["nodes"][i]] = max(through.get(w["nodes"][i], 0), float(top(w, np.array([w["s"][i]]))[0]))
    for w in W:
        L = w["s"][-1]; c = joined[w["nodes"][0]]
        if L < .5: continue
        if tall[c] < 2.2 or (kind != "road" and long[c] < 12):  # a small bridge over a drain or a lake: the road stays level between two parapets
            if kind != "road" or L < 4 or w.get("hit") or w["hw"] in ("service", "track"): continue
            n = max(3, int(math.ceil(L / 4)) + 1); s = np.linspace(0, L, n); x, y = np.interp(s, w["s"], w["xy"][:, 0]), np.interp(s, w["s"], w["xy"][:, 1]); z = np.full(n, .8)
            if deg[w["nodes"][0]] == 1: z = np.minimum(z, .4 + .15 * s)
            if deg[w["nodes"][-1]] == 1: z = np.minimum(z, .4 + .15 * (L - s))
            small += 1; lon, lat = B.transform(x, y); feats.append(dict(kind=kind, name=w["name"], color=w["color"], w=round(w["w"], 1), building=0, fill=0, z=",".join(str(int(round(v * 10))) for v in z), geom=shapely.LineString(np.column_stack([lon, lat])), xy=np.column_stack([x, y, z]))); continue
        n = max(2, int(math.ceil(L / 12)) + 1); s = np.linspace(0, L, n)
        x, y = np.interp(s, w["s"], w["xy"][:, 0]), np.interp(s, w["s"], w["xy"][:, 1])
        # climb from both ends, so a single long way still rises between its nodes
        z = top(w, s); e = [through.get(w["nodes"][0]), through.get(w["nodes"][-1])]
        if L > 1 and (e[0] or e[1]):  # a ramp that joins the side of a flyover meets it at its height, a little steeper if it has to
            z = z + (e[0] - z[0] if e[0] else 0) * (1 - s / L) + (e[1] - z[-1] if e[1] else 0) * (s / L)
        for a in range(0, n - 1, 10):
            b = min(n, a + 11)
            if b - a < 2: continue
            lon, lat = B.transform(x[a:b], y[a:b])
            feats.append(dict(kind=kind, name=w["name"], color=w["color"], w=round(w["w"], 1), building=w["building"], fill=0,
                              z=",".join(str(int(round(v * 10))) for v in z[a:b]), geom=shapely.LineString(np.column_stack([lon, lat])), xy=np.column_stack([x[a:b], y[a:b], z[a:b]])))

for c in railways:
    if len(c) < 2 or np.hypot(*(c[-1] - c[0])) < 5: continue
    lon, lat = B.transform(*c.T); feats.append(dict(kind="rail", name="Railway bridge", color="#6d7a80", w=4.4, building=0, fill=0, z=",".join(["3"] * len(c)), geom=shapely.LineString(np.column_stack([lon, lat])), xy=np.column_stack([c, np.full(len(c), .3)])))
print(small, "small road bridges")
sup = shapely.centroid(shapely.from_wkb(np.array([bytes(r[0]) for r in con.execute(f"select wkb from '{RAW}/infrastructure.parquet' where class in ('bridge_support','pier')").fetchall()], dtype=object)))
sup = shapely.points(np.column_stack(F.transform(shapely.get_x(sup), shapely.get_y(sup)))); st = shapely.STRtree(sup)
used, made = set(), []
for f in feats:
    if f["kind"] in ("foot", "rail") or f["fill"]: continue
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
pq2.write_table(pa.table({**{k: [f[k] for f in feats] for k in ("kind", "name", "color", "w", "building", "fill", "z")}, "wkb": w([f["geom"] for f in feats])}), RAW / "decks.parquet")
pq2.write_table(pa.table({**{k: [float(q[k]) if k == "h" else q[k] for q in piers] for k in ("h", "gen", "metro")}, "wkb": w([shapely.Point(B.transform(*q["p"])) for q in piers])}), RAW / "piers.parquet")
pq2.write_table(pa.table({**{k: [r[k] for r in rails] for k in ("line", "color", "underground", "building")}, "wkb": w([shapely.LineString(r["pts"]) for r in rails])}), RAW / "metro_lines.parquet")
sts = {}
for e in metro:
    if e["type"] == "node" and e["tags"].get("station") == "subway" and e["tags"].get("railway") in ("station", "construction", "stop") and e["tags"].get("name"):
        sts.setdefault(e["tags"]["name"], e)
pq2.write_table(pa.table({"name": list(sts), "name_kn": [e["tags"].get("name:kn") for e in sts.values()], "wkb": w([shapely.Point(e["lon"], e["lat"]) for e in sts.values()])}), RAW / "metro_stations.parquet")
from collections import Counter
print(Counter(f["kind"] for f in feats), "piers mapped", sum(1 - q["gen"] for q in piers), "generated", sum(q["gen"] for q in piers), Counter(r["line"] for r in rails), "stations", len(sts))
