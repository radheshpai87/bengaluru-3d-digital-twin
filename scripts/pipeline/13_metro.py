"""Facts and a small plan for the 500 m around each Namma Metro station, for the public pages at /metro.

These pages are open to everyone, so they use only data with a clear open licence: OpenStreetMap and Overture Maps, Google Open
Buildings, Meta and WRI canopy, Landsat, Sentinel-2, Copernicus terrain and BMTC stops. The MOD Foundation drains, lakes and
wards are left out on purpose.
Writes data/tiles/metro.json and data/tiles/metro/<slug>.jpg.
"""
import json, math, re, time
from datetime import date
import duckdb, numpy as np, rasterio, shapely
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as nd
from surface import ground
from config import RAW, OUT, UTM

R, t0 = 500, time.time(); con = duckdb.connect(); con.execute("INSTALL spatial; LOAD spatial"); T = Transformer.from_crs("EPSG:4326", UTM, always_xy=True)
geo = lambda w: shapely.from_wkb([bytes(x) for x in w])
utm = lambda g: shapely.transform(g, lambda p: np.stack(T.transform(p[:, 0], p[:, 1]), 1))
get = lambda q: con.execute(q).fetchall()
names, kn, w = zip(*get(f"SELECT name, name_kn, wkb FROM '{RAW}/metro_stations.parquet' ORDER BY name")); ll = shapely.get_coordinates(geo(w)); st = np.stack(T.transform(ll[:, 0], ll[:, 1]), 1)
lines = get(f"SELECT line, color, underground, building, wkb FROM '{RAW}/metro_lines.parquet'"); lg = utm(geo([r[4] for r in lines])); lt = shapely.STRtree(lg)
box = " OR ".join(f"(x BETWEEN {x-.0052:.5f} AND {x+.0052:.5f} AND y BETWEEN {y-.0050:.5f} AND {y+.0050:.5f})" for x, y in ll)
b = get(f"SELECT h, area, wkb FROM (SELECT h, area, wkb, ST_X(ST_Centroid(ST_GeomFromWKB(wkb))) x, ST_Y(ST_Centroid(ST_GeomFromWKB(wkb))) y FROM '{RAW}/buildings_h.parquet') WHERE {box}"); bh = np.array([r[0] for r in b]); bg = utm(geo([r[2] for r in b])); bc = shapely.get_coordinates(shapely.centroid(bg)); bt = shapely.STRtree(shapely.points(bc)); print(len(b), "buildings", f"{time.time()-t0:.0f}s", flush=True)
tr = np.array(get(f"SELECT lon, lat, h FROM (SELECT lon, lat, h, lon x, lat y FROM '{RAW}/trees.parquet') WHERE {box}"), float); tp = np.stack(T.transform(tr[:, 0], tr[:, 1]), 1); tt = shapely.STRtree(shapely.points(tp))
pl = get(f"SELECT category, wkb FROM '{RAW}/places.parquet' WHERE confidence>=0.6 AND name IS NOT NULL AND category IS NOT NULL AND coalesce(operating_status,'open')='open'"); pp = shapely.get_coordinates(utm(geo([r[1] for r in pl]))); pt = shapely.STRtree(shapely.points(pp))
bus = json.loads((RAW / "bus_stops.json").read_text()); bp = np.stack(T.transform([s["lon"] for s in bus], [s["lat"] for s in bus]), 1); bst = shapely.STRtree(shapely.points(bp))
rd = get(f"SELECT class, wkb FROM '{RAW}/segments.parquet' WHERE subtype='road' AND class NOT IN ('footway','path','steps','track','cycleway','bridleway')"); rg = utm(geo([r[1] for r in rd])); rt = shapely.STRtree(rg)
wt = utm(geo([r[0] for r in get(f"SELECT wkb FROM '{RAW}/water.parquet'")])); wtt = shapely.STRtree(wt)
gz, gT = ground(); level = lambda lon, lat: float(nd.map_coordinates(gz, [[(lat-gT.f)/gT.e-.5], [(lon-gT.c)/gT.a-.5]], order=1)[0])
nv, ht = rasterio.open(RAW / "ndvi_20m.tif"), rasterio.open(RAW / "heat_30m.tif"); print("loaded", f"{time.time()-t0:.0f}s", flush=True)

GROUPS = [("education", r"school|educat|learning|college|universit|library"), ("health", r"hospital|clinic|health|medic|dental|pharmacy|diagnostic"), ("food", r"restaurant|eatery|cafe|coffee|^bar$|food|bakery|beverage"), ("shops", r"shopping|store|mall"), ("banks", r"bank|^atm$"), ("parks", r"^park$")]
def around(src, x, y):
    a = src.read(1, window=rasterio.windows.from_bounds(x-R, y-R, x+R, y+R, src.transform)); n, m = a.shape; yy, xx = np.mgrid[:n, :m]
    return a[(np.hypot((xx+.5)/m-.5, (yy+.5)/n-.5) <= .5) & np.isfinite(a)]
W = {"motorway": 15, "trunk": 14, "primary": 12.5, "secondary": 10.5, "tertiary": 8}
def plan(path, x, y, near, bi, ti):
    """North up, 1 km across."""
    N, k = 1600, 1600/(2*R+40); q = lambda p: [((a-x)*k+N/2, N/2-(c-y)*k) for a, c in p]; im = Image.new("RGB", (N, N), "#eef2ec"); d = ImageDraw.Draw(im); disc = shapely.Point(x, y).buffer(R)
    for i in wtt.query(disc, "intersects"):
        for g in shapely.get_parts(shapely.intersection(shapely.make_valid(wt[i]), disc)):
            if g.geom_type == "Polygon" and not g.is_empty: d.polygon(q(g.exterior.coords), fill="#9fc9d4")
    for i in rt.query(disc, "intersects"): d.line(q(shapely.get_coordinates(rg[i])), fill="#ccd4ce", width=max(3, round(W.get(rd[i][0], 5.5)*k)), joint="curve")
    for i in ti: r = tr[i, 2]*.3*k; a, c = q([tp[i]])[0]; d.ellipse([a-r, c-r, a+r, c+r], fill="#8fb479")
    for i in bi:
        for g in shapely.get_parts(bg[i]): d.polygon(q(g.exterior.coords), fill="#3f4d46")
    for i in near: d.line(q(shapely.get_coordinates(lg[i])), fill=lines[i][1], width=round(9*k), joint="curve")
    a = N/2; d.ellipse([a-26, a-26, a+26, a+26], fill="#ffffff", outline="#12201a", width=9)
    mask = Image.new("L", (N, N), 0); ImageDraw.Draw(mask).ellipse([a-R*k, a-R*k, a+R*k, a+R*k], fill=255); out = Image.new("RGB", (N, N), "#ffffff"); out.paste(im, mask=mask); out.resize((800, 800), Image.LANCZOS).save(path, "JPEG", quality=80, optimize=True, progressive=True)

slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-"); (OUT / "metro").mkdir(exist_ok=True); A = math.pi*R*R; rows, used = [], set()
for i, name in enumerate(names):
    x, y = st[i]; P = shapely.Point(x, y); disc = P.buffer(R); near = lt.query(P.buffer(140), "intersects"); bi = bt.query(disc, "contains"); ti = tt.query(disc, "contains"); pi = [pl[j][0] for j in pt.query(disc, "contains")]; si = bst.query(disc, "contains"); s = slug(name)
    if s in used or len(bi) < 20: print("skipped", name, len(bi)); continue
    used.add(s); h = bh[bi]; ar = shapely.area(bg[bi]); fl = np.maximum(1, np.round(h/3.2)); v, g = around(nv, x, y), around(ht, x, y); d = np.hypot(*(st-st[i]).T); order = [j for j in np.argsort(d)[1:4] if d[j] < 4000]
    ln = {}; [ln.setdefault(lines[j][0], []).append((lines[j][2], lines[j][3])) for j in near]
    rows.append({"slug": s, "name": name, "kn": kn[i], "lat": round(ll[i, 1], 5), "lon": round(ll[i, 0], 5), "lines": [{"name": k, "color": next(q[1] for q in lines if q[0] == k), "open": any(not z[1] for z in z0), "underground": all(z[0] for z in z0)} for k, z0 in ln.items()],
        "buildings": len(bi), "covered": round(float(ar.sum()/A), 3), "height": round(float(np.median(h)), 1), "tall": int((h > 15).sum()), "far": round(float((ar*fl).sum()/A), 2), "trees": len(ti), "green": round(float((v >= .4).mean()), 3), "heat": round(float(np.median(g)), 1), "level": round(level(*ll[i])), "bus": len(si), "busNames": sorted({bus[j]["name"] for j in si})[:6],
        "places": {k: sum(bool(re.search(p, c)) for c in pi) for k, p in GROUPS}, "near": [{"slug": slug(names[j]), "name": names[j], "m": int(round(d[j], -1))} for j in order]})
    plan(OUT / "metro" / f"{s}.jpg", x, y, near, bi, ti)
ok = {r["slug"] for r in rows}
for r in rows: r["near"] = [n for n in r["near"] if n["slug"] in ok]
for k in ("trees", "green", "heat", "far", "buildings"):  # where each station stands among the others
    a = np.array([r[k] for r in rows])
    for r in rows: r.setdefault("rank", {})[k] = int((a > r[k]).sum()+1)
(OUT / "metro.json").write_text(json.dumps({"built": date.today().isoformat(), "radius": R, "stations": rows}, ensure_ascii=False)); print(len(rows), "stations", f"{sum(f.stat().st_size for f in (OUT / 'metro').glob('*.jpg'))/1e6:.1f} MB of plans, {time.time()-t0:.0f}s"); print(json.dumps(rows[30], ensure_ascii=False))
