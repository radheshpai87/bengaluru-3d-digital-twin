"""Pack every layer into one PMTiles archive (zoom 9-15) plus a small metadata file.

Buildings, decks, piers and trees are written whole into the single tile holding their
centroid, so the 3D scene can rebuild exact shapes with no clipped or duplicated pieces.
"""
import gzip, io, json, time
import contourpy, duckdb, numpy as np, pyarrow as pa, rasterio, shapely
from PIL import Image
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from pyproj import Transformer
from scipy import ndimage as nd
from collections import defaultdict
from surface import ground
from config import DISTRICTS, RAW, OUT, WEST, SOUTH, EAST, NORTH, OVERTURE_RELEASE

t0 = time.time(); con = duckdb.connect(); con.execute("INSTALL spatial; LOAD spatial; SET preserve_insertion_order=false; SET geometry_always_xy=true")
M = "ST_Transform(ST_Force2D({}),'EPSG:4326','EPSG:3857')"
def table(name, sql): con.execute(f"CREATE OR REPLACE TABLE {name} AS SELECT *, ST_X(ST_Centroid(g)) cx, ST_Y(ST_Centroid(g)) cy, ST_XMin(g) x0, ST_XMax(g) x1, ST_YMin(g) y0, ST_YMax(g) y1 FROM ({sql})"); print(name, con.execute(f"select count(*) from {name}").fetchall()[0][0], f"{time.time()-t0:.0f}s", flush=True)
wkb = lambda c="wkb": M.format(f"ST_GeomFromWKB({c})")

USE = """CASE WHEN {c} IN ('hospital','clinic') OR {s}='medical' THEN 'health' WHEN {s}='education' OR {c} IN ('school','college','university','kindergarten') THEN 'education'
 WHEN {s}='religious' THEN 'religious' WHEN {s} IN ('civic','service','military') THEN 'civic' WHEN {s}='industrial' OR {c} IN ('industrial','warehouse','factory','works') THEN 'industrial'
 WHEN {s}='transportation' THEN 'transport' WHEN {s}='commercial' OR {c} IN ('commercial','retail','office','hotel','supermarket') THEN 'commercial'
 WHEN {s}='residential' OR {c} IN ('residential','apartments','house','detached','terrace','dormitory') THEN 'residential' END"""
con.execute(f"CREATE TABLE lu AS SELECT {USE.format(s='subtype', c='class')} u, ST_GeomFromWKB(wkb) g, ST_Area(ST_GeomFromWKB(wkb)) a FROM '{RAW}/land_use.parquet' WHERE ST_Dimension(ST_GeomFromWKB(wkb))=2")
con.execute(f"""CREATE TABLE b0 AS SELECT row_number() OVER () fid, b.*, e.e, {USE.format(s='b.subtype', c='b.class')} u0, ST_Centroid(ST_GeomFromWKB(b.wkb)) pt
  FROM (SELECT *, file_row_number r FROM read_parquet('{RAW}/buildings_h.parquet', file_row_number=true)) b JOIN (SELECT *, file_row_number r FROM read_parquet('{RAW}/buildings_flag.parquet', file_row_number=true)) e USING (r)""")
con.execute("CREATE TABLE hint AS SELECT fid, arg_min(u, a) u FROM b0 JOIN lu ON ST_Within(b0.pt, lu.g) WHERE lu.u IS NOT NULL GROUP BY fid")
table("buildings", f"SELECT b0.fid::BIGINT fid, b0.name n, round(h*10)::INT h, hs::INT hs, e::INT e, coalesce(u0, hint.u, 'unknown') u, (u0 IS NOT NULL)::INT um, b0.id oid, area, {wkb()} g FROM b0 LEFT JOIN hint USING (fid)")
con.execute("COPY (SELECT u, um, count(*) n FROM buildings GROUP BY ALL) TO '%s/use_counts.json'" % RAW)

dq = ",".join(f"'{d}'" for d in DISTRICTS)
con.execute(f"CREATE TABLE dist AS SELECT ST_Union_Agg(geom) g FROM ST_Read('{RAW}/divisions.geojson') WHERE name IN ({dq})")
con.execute(f"CREATE TABLE distm AS SELECT ST_Buffer({M.format('g')}, 400) g FROM dist")
table("districts", f"SELECT name n, {M.format('geom')} g FROM ST_Read('{RAW}/divisions.geojson') WHERE name IN ({dq})")
def clip(t): con.execute(f"DELETE FROM {t} USING distm WHERE NOT ST_Intersects(ST_Point(cx, cy), distm.g)"); print("  clipped", t, con.execute(f"select count(*) from {t}").fetchall()[0][0], flush=True)
clip("buildings")
# roads, split so that bridges and tunnels are flagged from Overture's rules
# Widths are typical for the class unless mapped. One carriageway of a divided road is about half of it, and a link is two lanes: otherwise the two sides and their ramps run into one grey field.
W = "CASE class WHEN 'motorway' THEN 15 WHEN 'trunk' THEN 14 WHEN 'primary' THEN 12.5 WHEN 'secondary' THEN 10.5 WHEN 'tertiary' THEN 8 WHEN 'service' THEN 4 WHEN 'footway' THEN 2 WHEN 'path' THEN 1.6 WHEN 'steps' THEN 2 WHEN 'cycleway' THEN 2 WHEN 'standard_gauge' THEN 3.4 ELSE 5.5 END"
HALF = "CASE class WHEN 'motorway' THEN 9.5 WHEN 'trunk' THEN 10.5 WHEN 'primary' THEN 8.5 WHEN 'secondary' THEN 7.5 WHEN 'tertiary' THEN 6.5 ELSE 5.5 END"
BIG = "class IN ('motorway','trunk','primary','secondary','tertiary')"
con.execute(f"""CREATE TABLE oneway AS SELECT id FROM '{RAW}/network.parquet' WHERE len(coalesce(list_filter(access_restrictions, lambda x: x.access_type='denied' AND x."when".heading IS NOT NULL AND x."when".vehicle IS NULL AND x."when".during IS NULL
  AND (x."when".mode IS NULL OR list_has_any(x."when".mode, ['vehicle','motor_vehicle','car']))), []))>0""")
table("roads", f"""SELECT name n, class c, round(CASE WHEN len(coalesce(width_rules,[]))=1 AND width_rules[1]."between" IS NULL AND width_rules[1].value BETWEEN 3 AND 30 AND {BIG} THEN width_rules[1].value WHEN subclass='link' THEN 7.5 WHEN {BIG} AND id IN (SELECT id FROM oneway) THEN {HALF} ELSE {W} END, 1)::DOUBLE w,
  (len(coalesce(list_filter(level_rules, lambda x: x.value>0 AND x."between" IS NULL),[]))>0)::INT br,
  (len(coalesce(list_filter(level_rules, lambda x: x.value<0 AND x."between" IS NULL),[]))>0)::INT tn, {wkb()} g FROM '{RAW}/segments.parquet' WHERE subtype IN ('road','rail') AND class<>'subway'""")
table("ground", f"""SELECT k, n, {wkb()} g FROM (
  SELECT CASE WHEN subtype IN ('park') OR class IN ('garden','village_green') THEN 'park' WHEN subtype IN ('recreation','golf') THEN 'sport' WHEN class='grass' THEN 'grass' WHEN subtype IN ('agriculture','horticulture') THEN 'farm'
    WHEN subtype='cemetery' THEN 'cemetery' WHEN subtype='education' THEN 'campus' WHEN subtype='medical' THEN 'medical' WHEN subtype='military' THEN 'military' WHEN class='industrial' THEN 'industrial' END k, name n, wkb FROM '{RAW}/land_use.parquet'
  UNION ALL SELECT CASE WHEN subtype='forest' THEN 'wood' WHEN subtype IN ('shrub','grass') THEN 'scrub' WHEN subtype='wetland' THEN 'wetland' END, name, wkb FROM '{RAW}/land.parquet'
  UNION ALL SELECT 'apron', name, wkb FROM '{RAW}/infrastructure.parquet' WHERE class IN ('runway','taxiway','apron')
  UNION ALL SELECT 'water', name, wkb FROM '{RAW}/water.parquet' WHERE subtype NOT IN ('canal','stream','physical','ocean') AND class<>'wastewater') WHERE k IS NOT NULL AND ST_Dimension(ST_GeomFromWKB(wkb))=2""")
def geo(n, cols): return f"SELECT {cols}, {M.format('geom')} g FROM ST_Read('{RAW}/{n}.geojson')"
table("lakes_lost", geo("lakes_lost", "name n, year y"))
table("drains", geo("drains_primary", "'primary' k, \"Drain num\" n, valley v") + " UNION ALL " + geo("drains_secondary", "'secondary' k, \"Drain num\" n, valley v"))
table("wards", geo("gba_wards", "ward_name n, ward_name_kn kn, ward_id no, Corporation co")); table("city", geo("gba_boundary", "1 a"))
table("decks", f"SELECT kind k, name n, color c, w, building b, fill f, z, {wkb()} g FROM '{RAW}/decks.parquet'")
table("piers", f"SELECT round(h*10)::INT h, gen, metro m, {wkb()} g FROM '{RAW}/piers.parquet'")
table("metro", f"SELECT line l, color c, underground u, building b, {wkb()} g FROM '{RAW}/metro_lines.parquet'")
table("stations", f"SELECT name n, name_kn kn, {wkb()} g FROM '{RAW}/metro_stations.parquet'")
table("openland", f"SELECT round(area)::INT a, {wkb()} g FROM '{RAW}/openland.parquet'")
table("places", f"SELECT name n, category c, {wkb()} g FROM '{RAW}/places.parquet' WHERE confidence>=0.6 AND name IS NOT NULL AND coalesce(operating_status,'open')='open'")
bs = json.loads((RAW / "bus_stops.json").read_text()); con.register("bsv", pa.table({k: [b[k] for b in bs] for k in ("name", "lon", "lat")})); table("bus", f"SELECT name n, {M.format('ST_Point(lon,lat)')} g FROM bsv")
table("trees", f"SELECT h::INT h, (hash(lon,lat)%100)::INT r, {M.format('ST_Point(lon,lat)')} g FROM '{RAW}/trees.parquet'")
# ground surface for the whole region: Copernicus is a surface model, so open and smooth it first
z, T = ground(); xs = T.c+(np.arange(z.shape[1])+.5)*T.a; ys = T.f+(np.arange(z.shape[0])+.5)*T.e
cg = contourpy.contour_generator(xs, ys, z); cl, ce = [], []
for lv in range(600, 1500, 5):
    for ln in cg.lines(lv):
        if len(ln) > 14: 
            for a in range(0, len(ln)-1, 200): cl.append(shapely.to_wkb(shapely.LineString(ln[a:a+201]))) if len(ln[a:a+201]) > 1 else None; ce.append(lv) if len(ln[a:a+201]) > 1 else None
with open(OUT / "terrain.pmtiles.part", "wb") as f:
    w = Writer(f); ids = []
    for q in range(7, 13):
        tx = lambda lo: int((lo+180)/360*2**q); ty = lambda la: int((1-np.arcsinh(np.tan(np.radians(la)))/np.pi)/2*2**q)
        ids += [(zxy_to_tileid(q, x, y), q, x, y) for x in range(tx(WEST), tx(EAST)+1) for y in range(ty(NORTH), ty(SOUTH)+1)]
    for tid, q, x, y in sorted(ids):
        n = 2**q; px = (np.arange(256)+.5)/256; lo = (x+px)/n*360-180; la = np.degrees(np.arctan(np.sinh(np.pi*(1-2*(y+px)/n))))
        c = np.meshgrid((la-T.f)/T.e-.5, (lo-T.c)/T.a-.5, indexing="ij"); e = nd.map_coordinates(z, c, order=1, mode="nearest")+32768
        im = np.stack([e//256, e%256, (e*256)%256], -1).astype("uint8"); b = io.BytesIO(); Image.fromarray(im).save(b, "WEBP", lossless=True); w.write_tile(tid, b.getvalue())
    e7 = lambda v: int(v*1e7)
    w.finalize({"tile_type": TileType.WEBP, "tile_compression": Compression.NONE, "min_lon_e7": e7(WEST), "min_lat_e7": e7(SOUTH), "max_lon_e7": e7(EAST), "max_lat_e7": e7(NORTH), "center_zoom": 10, "center_lon_e7": e7(77.5946), "center_lat_e7": e7(12.9716)}, {"name": "Bengaluru ground", "encoding": "terrarium"})
con.register("cv", pa.table({"e": ce, "wkb": pa.array(cl, pa.binary())})); table("contours", f"SELECT e::INT e, {wkb()} g FROM cv")

for t in ("roads", "ground", "places", "trees", "bus"): clip(t)
# weeds and hyacinth on lakes read as canopy: no trees on water
con.execute("CREATE TABLE wt AS SELECT DISTINCT trees.rowid r FROM trees JOIN (SELECT g FROM ground WHERE k='water' AND ST_Area(g)>300) w ON ST_Intersects(w.g, trees.g)"); con.execute("DELETE FROM trees WHERE rowid IN (SELECT r FROM wt)"); print("trees after removing those on water", con.execute("select count(*) from trees").fetchall()[0][0], flush=True)

R = 20037508.342789244
IV = Transformer.from_crs('EPSG:3857', 'EPSG:4326', always_xy=True); BX = Transformer.from_crs('EPSG:4326', 'EPSG:3857', always_xy=True); bx0, by0 = BX.transform(WEST, SOUTH); bx1, by1 = BX.transform(EAST, NORTH)
def emit(layer, cols, z, where="true", own=False, simp=0, fid=None, buf=64):
    n = 2**z; s = f"{2*R/n!r}::DOUBLE"; col = cols + (f", {fid}" if fid else "")
    if own: src = f"SELECT *, floor((cx+{R})/{s})::INT tx, floor(({R}-cy)/{s})::INT ty FROM {layer} WHERE {where}"
    else: src = f"SELECT * FROM (SELECT *, unnest(generate_series(floor((greatest(x0,{bx0})+{R})/{s})::INT, floor((least(x1,{bx1})+{R})/{s})::INT)) tx FROM {layer} WHERE {where}) t, LATERAL (SELECT unnest(generate_series(floor(({R}-least(y1,{by1}))/{s})::INT, floor(({R}-greatest(y0,{by0}))/{s})::INT)) ty)"
    g = f"ST_SimplifyPreserveTopology(g,{simp})" if simp else "g"
    q = f"""SELECT tx, ty, ST_AsMVT({{{', '.join(f"'{c.strip()}': {c.strip()}" for c in col.split(','))}, 'mg': mg}}, '{layer}', 4096, 'mg'{f", '{fid}'" if fid else ''}) FROM (
      SELECT *, ST_AsMVTGeom({g}, ST_Extent(ST_MakeEnvelope(-{R}+tx*{s}, {R}-(ty+1)*{s}, -{R}+(tx+1)*{s}, {R}-ty*{s})), 4096, {buf}, {str(not own).lower()}) mg FROM ({src})) WHERE mg IS NOT NULL AND NOT ST_IsEmpty(mg) AND (ST_Dimension(mg)<2 OR ST_Area(mg)>0) GROUP BY tx, ty"""
    k = 0
    for x, y, b in con.execute(q).fetchall():
        if b: tiles[(z, x, y)].append(bytes(b)); k += len(b)
    size[layer] += k; print("  ", z, layer, f"{k/1e6:.1f}MB {time.time()-t0:.0f}s", flush=True)
tiles, size = defaultdict(list), defaultdict(int); major = "c IN ('motorway','trunk','primary')"; mid = "c IN ('motorway','trunk','primary','secondary','tertiary','standard_gauge')"
for z in range(9, 16):
    px = 156543.03/2**z; s = px*.35 if z < 15 else 0
    emit("city", "a", z, simp=s); emit("districts", "n", z, simp=s); emit("wards", "n,kn,no,co", z, simp=s); emit("ground", "k,n", z, where=f"ST_Area(g)>{(px*3)**2}" if z < 14 else "true", simp=s)
    emit("roads", "n,c,w,br,tn", z, where=major if z < 12 else mid if z < 13 else "c NOT IN ('footway','path','steps','service','track','cycleway')" if z < 14 else "true", simp=s)
    emit("metro", "l,c,u,b", z, simp=s); emit("stations", "n,kn", z); emit("lakes_lost", "n,y", z, simp=s)
    if z >= 10: emit("drains", "k,n,v", z, where="k='primary'" if z < 12 else "true", simp=s)
    if z >= 12: emit("openland", "a", z, where=f"a>{ {12: 3000, 13: 1000, 14: 300}.get(z, 0)}", simp=s); emit("contours", "e", z, where="e%20=0" if z < 14 else "true", simp=s)
    if z >= 13: emit("buildings", "n,h,hs,e,u,um", z, where={13: "area>350 OR h>220 OR e>0", 14: "area>70 OR e>0"}.get(z, "true"), own=True, simp={13: 4, 14: 1.2}.get(z, 0), fid="fid"); emit("decks", "k,n,c,w,b,f,z", z, own=True)
    if z >= 14: emit("bus", "n", z); emit("places", "n,c", z, where="true" if z > 14 else "hash(n)%6=0"); emit("piers", "h,gen,m", z, own=True); emit("trees", "h,r", z, where="true" if z > 14 else "h>=12 AND r<35", own=True)
    print("zoom", z, f"{time.time()-t0:.0f}s", flush=True)
with open(OUT / "bengaluru.pmtiles.part", "wb") as f:
    w = Writer(f)
    for k in sorted(tiles, key=lambda k: zxy_to_tileid(*k)): w.write_tile(zxy_to_tileid(*k), gzip.compress(b"".join(tiles[k]), 7, mtime=0))
    e7 = lambda v: int(v*1e7)
    w.finalize({"tile_type": TileType.MVT, "tile_compression": Compression.GZIP, "min_lon_e7": e7(WEST), "min_lat_e7": e7(SOUTH), "max_lon_e7": e7(EAST), "max_lat_e7": e7(NORTH), "center_zoom": 12, "center_lon_e7": e7(77.5946), "center_lat_e7": e7(12.9716)},
      {"name": "Bengaluru", "attribution": "OpenStreetMap, Overture Maps", "vector_layers": [{"id": k, "fields": {}, "minzoom": 9, "maxzoom": 15} for k in size]})
# swap in only when complete, so a running server never reads half a file
for n in ("terrain", "bengaluru"): (OUT / f"{n}.pmtiles.part").replace(OUT / f"{n}.pmtiles")
S = {}
for sql, kind in (("SELECT n, ST_X(c), ST_Y(c) FROM (SELECT n, ST_Centroid(g) c FROM stations)", "station"), ("SELECT n, ST_X(c), ST_Y(c) FROM (SELECT regexp_replace(n,'^[0-9]+ - ','') n, ST_Centroid(g) c FROM wards)", "ward"),
  ("SELECT n, avg(cx), avg(cy) FROM ground WHERE k='water' AND n IS NOT NULL GROUP BY n, floor(cx/3000), floor(cy/3000)", "lake"), ("SELECT n, avg(cx), avg(cy) FROM ground WHERE k<>'water' AND n IS NOT NULL GROUP BY n, floor(cx/3000), floor(cy/3000)", "place"),
  ("SELECT n, arg_max(cx, ST_Length(g)), arg_max(cy, ST_Length(g)) FROM roads WHERE n IS NOT NULL GROUP BY n, floor(cx/4000), floor(cy/4000)", "road"), ("SELECT n, cx, cy FROM buildings WHERE n IS NOT NULL", "building"), ("SELECT n, cx, cy FROM places", "place")):
    for n, x, y in con.execute(sql).fetchall():
        if n and len(n) > 1: S.setdefault((n.strip().lower(), round(x/400), round(y/400)), [n.strip(), kind, *(round(v, 5) for v in IV.transform(x, y))])
(OUT / "search.json").write_text(json.dumps(list(S.values()), ensure_ascii=False, separators=(",", ":"))); print("search entries", len(S))
hr = json.loads((RAW / "height_report.json").read_text()); cnt = lambda t: con.execute(f"select count(*) from {t}").fetchall()[0][0]
(OUT / "meta.json").write_text(json.dumps({"built": time.strftime("%Y-%m-%d"), "overture": OVERTURE_RELEASE, "bounds": [WEST, SOUTH, EAST, NORTH], "heights": hr, "counts": {k: cnt(k) for k in ("buildings", "trees", "roads", "lakes_lost", "drains", "wards", "bus", "places", "stations", "openland")}}))
big = sorted(((sum(map(len, v)), k) for k, v in tiles.items()), reverse=True)[:4]; print({k: f"{v/1e6:.1f}MB" for k, v in size.items()}, len(tiles), "tiles", f"{(OUT/'bengaluru.pmtiles').stat().st_size/1e6:.1f} MB", "largest raw", big)
