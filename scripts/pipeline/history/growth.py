"""The whole city in 1985, 2000, 2015 and today.

Satellites have recorded since 1985 when each 30 m of ground was first built on (World Settlement Footprint Evolution, DLR, CC BY 4.0). Today's buildings are put on that clock.
It says when the land was built on, not when each building went up: shapes are today's, and heights in earlier years are capped at what was usual then.
Buildings are gathered into 80 m squares, or there would be fourteen lakh of them.
"""
import duckdb, rasterio
from common import *

R, CELL = 17000, 80; C = local([77.6050], [12.9700])[0]; disc = Point(C).buffer(R, 128); NOW = 2023
g = duckdb.sql(f"SELECT wkb, h, area FROM '{RAW}/buildings_h.parquet'").fetchnumpy(); c = shapely.get_coordinates(shapely.centroid(shapely.from_wkb([bytes(w) for w in g["wkb"]]))); p = local(c[:, 0], c[:, 1]); ok = np.hypot(*(p - C).T) < R - 60; c, p, h, a = c[ok], p[ok], g["h"][ok].astype(float), g["area"][ok].astype(float)
with rasterio.open(RAW / "history" / "WSFevolution_v1_76_12.tif") as d: w, T = d.read(1), d.transform; y = w[((c[:, 1] - T.f) / T.e).astype(int), ((c[:, 0] - T.c) / T.a).astype(int)].astype(int)
y = np.where(y == 0, NOW, np.maximum(y, 1985)); print(len(p), "buildings", {k: f"{(y <= k).mean():.0%}" for k in (1985, 2000, 2015)})
ij = np.floor((p - C + R) / CELL).astype(int); key = ij[:, 0] * 10000 + ij[:, 1]; o = np.lexsort((y, key)); key, y, h, a, p = key[o], y[o], h[o], a[o], p[o]; s = np.r_[0, np.flatnonzero(np.diff(key)) + 1]; n = np.diff(np.r_[s, len(key)]); A = np.add.reduceat(a, s); H = np.add.reduceat(a * h, s) / A; cum = np.cumsum(a); half = np.searchsorted(cum, cum[s] - a[s] + A / 2); Y = y[np.minimum(half, len(y) - 1)]
X = np.column_stack([np.add.reduceat(a * p[:, i], s) / A for i in (0, 1)]); side = np.clip(np.sqrt(A) * 1.08, 14, CELL - 8); big = A > 180; X, side, H, Y = X[big], side[big], H[big], Y[big]; mid = C + (np.column_stack([key[s] // 10000, key[s] % 10000])[big] + .5) * CELL - R; room = (CELL - side)[:, None] / 2; X = np.clip(X, mid - room, mid + room)
print(len(X), "squares", {k: int((Y <= k).sum()) for k in (1985, 2000, 2015, NOW)}); cells = np.column_stack([X[:, 0], X[:, 1], side * 10, H * 10, Y]).round().astype("<i2"); (OUT / "history-growth.bin").write_bytes(cells.tobytes())
def area(sql, least): return [q for w, in duckdb.sql(sql).fetchall() for e in [shapely.from_wkb(bytes(w))] for k in (getattr(e, "geoms", None) or [e]) if k.geom_type == "Polygon" for q in [Polygon(local(*shapely.get_coordinates(k.exterior).T))] if q.area > least and disc.intersects(q)]
water = shapely.union_all(area(f"SELECT wkb FROM '{RAW}/water.parquet' WHERE subtype NOT IN ('canal','stream','physical','ocean') AND class<>'wastewater'", 12000)).intersection(disc).simplify(8)
lost = [Polygon(local(*np.array(q)[:, :2].T)).buffer(0) for f in json.loads((RAW / "lakes_lost.geojson").read_text())["features"] for q in [f["geometry"]["coordinates"][0][0] if f["geometry"]["type"] == "MultiPolygon" else f["geometry"]["coordinates"][0]]]
park = shapely.union_all(area(f"SELECT wkb FROM '{RAW}/land_use.parquet' WHERE subtype IN ('park','recreation') OR class IN ('garden')", 60000)).intersection(disc).simplify(10); wood = shapely.union_all(area(f"SELECT wkb FROM '{RAW}/land.parquet' WHERE subtype='forest'", 60000)).intersection(disc).simplify(12); roads = []
for nm, cl, wk in duckdb.sql(f"SELECT coalesce(name,''), class, wkb FROM '{RAW}/segments.parquet' WHERE subtype IN ('road','rail') AND class IN ('motorway','trunk','primary','standard_gauge') AND coalesce(subclass,'')<>'link'").fetchall():
    q = shapely.get_coordinates(shapely.from_wkb(bytes(wk))); l = LineString(local(q[:, 0], q[:, 1])); low = nm.lower(); since = 2007 if "nice" in low or "nandi infra" in low else 2010 if "electronic city flyover" in low or "elevated tollway" in low else 2002 if "outer ring" in low else 1900
    for k in shapely.get_parts(l.intersection(disc)):
        if k.length > 40: roads.append({"k": "rail" if cl == "standard_gauge" else "road", "y": since, "w": 26 if cl in ("motorway", "trunk") else 18, "line": ints(k.simplify(6).coords)})
for col, b, ug, wk in duckdb.sql(f"SELECT color, building, underground, wkb FROM '{RAW}/metro_lines.parquet'").fetchall():
    q = shapely.get_coordinates(shapely.from_wkb(bytes(wk)))
    if not b and not ug: roads += [{"k": "metro", "c": col, "y": NOW, "w": 34, "line": ints(k.simplify(6).coords)} for k in shapely.get_parts(LineString(local(q[:, 0], q[:, 1])).intersection(disc)) if k.length > 40]
at = lambda n, la, lo, y, t="": [n, *(round(float(v)) for v in local([lo], [la])[0]), t, y]
NAMES = [at("Old city", 12.9665, 77.5775, 1900, "The Pete, where it all began"), at("Electronic City", 12.8480, 77.6650, 1985, "Begun in 1978"), at("Whitefield", 12.9698, 77.7500, 2000, "A village until the tech parks came"), at("Outer Ring Road", 12.9352, 77.6950, 2002, "Finished in 2002"), at("Jayanagar", 12.9250, 77.5838, 1900, "Fields in 1955"), at("Indiranagar", 12.9784, 77.6408, 1900), at("Yelahanka", 13.1005, 77.5963, 1900), at("NICE Road", 12.8800, 77.5000, 2007), at("Bellandur lake", 12.9370, 77.6650, 1900), at("Peenya", 13.0285, 77.5190, 1900, "Factories since the 1970s")]
rnd = {k: int(a[y <= k].sum()) for k in (1985, 2000, 2015, NOW)}; (OUT / "history-growth.json").write_text(json.dumps({"c": [round(float(v), 1) for v in C], "r": R, "cell": CELL, "cells": len(X), "share": {k: round(float((y <= k).mean()), 3) for k in (1985, 2000, 2015)}, "buildings": len(p), "water": rings(water), "lost": rings(shapely.union_all([q for q in lost if disc.contains(q.centroid)])), "garden": rings(shapely.union_all([park, wood]).difference(water)), "roads": roads, "names": NAMES}, separators=(",", ":"))); print("roads", len(roads), [f"{(OUT / f).stat().st_size / 1e6:.2f} MB {f}" for f in ("history-growth.json", "history-growth.bin")])
