"""Road network for the traffic simulation: which streets join, which are one-way, and where the signals are.

From Overture Maps (OpenStreetMap). Every road is cut at its connectors, so two pieces that meet share an end point exactly.
Writes data/tiles/traffic.pmtiles: one gzipped JSON object per zoom-15 tile, in 1/4096 of a tile from that tile's corner:
  {"e": [[class, oneway, level, x0, y0, x1, y1, ...], ...], "s": [x, y, ...]}
oneway is 1 along the points, -1 against them, 0 both ways. A piece is kept whole in the tile that holds its middle.
"""
import collections, gzip, json, time
import duckdb, numpy as np, shapely
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from config import RAW, OUT, WEST, SOUTH, EAST, NORTH

CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "unknown"]
Z, n, U = 15, 2**15, 4096; t0 = time.time(); con = duckdb.connect()
# A closed road has no exception for anyone. "Private" streets stay: people who live there drive on them.
rows = con.execute(f"""SELECT class, wkb, list_transform(connectors, lambda c: c."at") cuts,
  coalesce(list_transform(list_filter(access_restrictions, lambda x: x.access_type='denied' AND x."when".heading IS NOT NULL AND x."when".vehicle IS NULL AND x."when".during IS NULL AND (x."when".mode IS NULL OR list_has_any(x."when".mode, ['vehicle','motor_vehicle','car']))), lambda x: x."when".heading), []) no,
  len(coalesce(list_filter(access_restrictions, lambda x: x.access_type='denied' AND x."between" IS NULL AND (x."when" IS NULL OR (x."when".heading IS NULL AND x."when".during IS NULL AND x."when".vehicle IS NULL AND x."when".recognized IS NULL AND (x."when".mode IS NULL OR list_has_any(x."when".mode, ['vehicle','motor_vehicle']))))), [])) shut,
  level_rules lv FROM '{RAW}/network.parquet' WHERE subtype='road' AND class IN ({','.join(repr(c) for c in CLASSES)})""").fetchall(); print(len(rows), f"roads {time.time()-t0:.0f}s", flush=True)
grid = lambda p: np.stack([(p[:, 0]+180)/360*n*U, (1-np.arcsinh(np.tan(np.radians(p[:, 1])))/np.pi)/2*n*U], 1)
tiles, one, closed, count = collections.defaultdict(lambda: {"e": [], "s": []}), 0, 0, 0
for c, w, at, no, shut, lv in rows:
    if shut or {"forward", "backward"} <= set(no): closed += 1; continue
    p = shapely.get_coordinates(shapely.from_wkb(bytes(w))); way = 1 if "backward" in no else -1 if "forward" in no else 0; one += way != 0
    d = np.concatenate([[0], np.cumsum(np.hypot((p[1:, 0]-p[:-1, 0])*.9743, p[1:, 1]-p[:-1, 1]))])
    if not d[-1]: continue
    f = d/d[-1]; cut = sorted({0, len(p)-1, *(int(np.abs(f-a).argmin()) for a in at or [])}); q = np.round(grid(p)).astype(int)
    for a, b in zip(cut, cut[1:]):
        mid = (f[a]+f[b])/2; lev = next((r["value"] for r in lv or [] if not r["between"] or (r["between"][0] or 0) <= mid <= (1 if r["between"][1] is None else r["between"][1])), 0)
        s = q[a:b+1]; s = s[np.concatenate([[True], (s[1:] != s[:-1]).any(1)])]
        if len(s) < 2: continue
        m = (s[0]+s[-1])//2//U; tiles[int(m[0]), int(m[1])]["e"].append([CLASSES.index(c), way, int(np.clip(lev, -3, 5)), *(s-m*U).ravel().tolist()]); count += 1
sig = shapely.get_coordinates(shapely.from_wkb([bytes(r[0]) for r in con.execute(f"SELECT wkb FROM '{RAW}/infrastructure.parquet' WHERE class='traffic_signals'").fetchall()]))
for x, y in np.round(grid(sig)).astype(int): tiles[int(x//U), int(y//U)]["s"] += [int(x % U), int(y % U)]
e7 = lambda v: int(v*1e7); part = OUT / "traffic.pmtiles.part"
with open(part, "wb") as f:
    w = Writer(f)
    for tid, x, y in sorted((zxy_to_tileid(Z, x, y), x, y) for x, y in tiles): w.write_tile(tid, gzip.compress(json.dumps(tiles[x, y], separators=(",", ":")).encode(), 9, mtime=0))
    w.finalize({"tile_type": TileType.UNKNOWN, "tile_compression": Compression.GZIP, "min_lon_e7": e7(WEST), "min_lat_e7": e7(SOUTH), "max_lon_e7": e7(EAST), "max_lat_e7": e7(NORTH), "center_zoom": Z, "center_lon_e7": e7(77.5946), "center_lat_e7": e7(12.9716)}, {"name": "Bengaluru road network", "attribution": "OpenStreetMap, Overture Maps", "classes": CLASSES})
part.replace(OUT / "traffic.pmtiles"); print(count, "pieces,", one, "one-way roads,", closed, "closed,", len(sig), "signals,", f"{(OUT / 'traffic.pmtiles').stat().st_size/1e6:.1f} MB, {time.time()-t0:.0f}s")
