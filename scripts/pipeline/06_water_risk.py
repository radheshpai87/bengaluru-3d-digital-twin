"""Waterlogging susceptibility and possible encroachment, from open terrain and mapped water.

This ranks places against each other. It is not a hydraulic simulation: no pipe sizes,
no soil survey, and 30 m terrain. Weights are judgement, stated in WEIGHTS.
"""
import heapq, json, math
import duckdb, numpy as np, pyarrow as pa, pyarrow.parquet as pq, rasterio, shapely
from PIL import Image
from pyproj import Transformer
from rasterio.features import rasterize
from rasterio.transform import from_origin, array_bounds
from rasterio.warp import Resampling, calculate_default_transform, reproject, transform_bounds
from scipy import ndimage as nd
from config import RAW, OUT, UTM, CORE

WEIGHTS = {"sink": .30, "near_drain_level": .25, "runoff": .25, "paved": .10, "lost_water": .10}
DRAIN_BUF = {"primary": 15, "secondary": 10}  # UDD 2025 reduced buffers: the smaller, so flags hold under old and new rules
RES = 30.0
F = Transformer.from_crs("EPSG:4326", UTM, always_xy=True)
to_utm = lambda g: shapely.transform(g, lambda c: np.column_stack(F.transform(c[:, 0], c[:, 1])))
def layer(n):
    fs = [f for f in json.loads((RAW / f"{n}.geojson").read_text())["features"] if f.get("geometry")]
    return fs, shapely.make_valid(to_utm(shapely.force_2d(np.array([shapely.geometry.shape(f["geometry"]) for f in fs]))))

# --- ground surface -------------------------------------------------------
l, b, r, t = transform_bounds("EPSG:4326", UTM, *CORE); m = 1500
l, t = math.floor((l-m)/RES)*RES, math.ceil((t+m)/RES)*RES; W, H = int((r+m-l)/RES), int((t-b+m)/RES); tr = from_origin(l, t, RES, RES)
dsm = np.zeros((H, W), "float32")
with rasterio.open(RAW / "dem_30m.tif") as ds:
    a = ds.read(1); bad = a < 400
    if bad.any(): a = a[tuple(nd.distance_transform_edt(bad, return_distances=False, return_indices=True))]
    reproject(a, dsm, src_transform=ds.transform, src_crs=ds.crs, dst_transform=tr, dst_crs=UTM, resampling=Resampling.bilinear)
# GLO-30 is a surface model: knock buildings and trees down with an opening, then smooth.
gnd = nd.gaussian_filter(nd.grey_opening(dsm, size=(5, 5)), 1.2)
print("ground", H, W, gnd.min(), gnd.max(), "filled gap cells", int(bad.sum()))

_, lakes = layer("lakes"); lostf, lost = layer("lakes_lost"); _, dp = layer("drains_primary"); _, ds_ = layer("drains_secondary")
con = duckdb.connect()
ow = to_utm(shapely.make_valid(shapely.from_wkb(np.array([bytes(x[0]) for x in con.execute(f"select wkb from '{RAW}/water.parquet' where subtype in ('lake','reservoir','pond','water') and class not in ('wastewater') ").fetchall()], dtype=object))))
ow = ow[(shapely.area(ow) > 400) & shapely.intersects(ow, shapely.box(l, t-H*RES, l+W*RES, t))]
ras = lambda g, v=1, at=True: rasterize(((x, v) for x in g if not x.is_empty), out_shape=(H, W), transform=tr, all_touched=at, dtype="float32") if len(g) else np.zeros((H, W), "float32")
water = np.maximum(ras(lakes, at=False), ras(ow, at=False)) > 0; D1, D2 = ras(dp) > 0, ras(ds_) > 0

# --- sinks, flow, height above drain -------------------------------------
N8 = [(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
def priority_flood(z):
    """Barnes et al. fill; also returns each cell's outlet and the order cells were reached."""
    H, W = z.shape; f = z.astype("float64").copy(); done = np.zeros((H, W), bool); par = np.full(H*W, -1, "int64"); order = []
    q = [(f[i, j], i, j) for i in range(H) for j in ((0, W-1) if 0 < i < H-1 else range(W))]
    for _, i, j in q: done[i, j] = True
    heapq.heapify(q)
    while q:
        v, i, j = heapq.heappop(q); order.append(i*W+j)
        for di, dj in N8:
            a, c = i+di, j+dj
            if 0 <= a < H and 0 <= c < W and not done[a, c]:
                done[a, c] = True; par[a*W+c] = i*W+j
                if f[a, c] < v + 1e-4: f[a, c] = v + 1e-4
                heapq.heappush(q, (f[a, c], a, c))
    return f, par, np.array(order)
fill, _, _ = priority_flood(gnd); sink = np.clip(fill - gnd - .05, 0, 6) * ~water
burn = gnd - 4.0*D1 - 2.0*(D2 & ~D1) - 2.0*water
_, par, order = priority_flood(burn)
drain = (D1 | D2 | water).ravel(); hand = np.full(H*W, np.nan); z = gnd.ravel().astype("float64"); ref = np.full(H*W, np.nan)
for k in order:  # outlets first
    p = par[k]; ref[k] = z[k] if drain[k] else (ref[p] if p >= 0 else z[k])
hand = np.clip(z - ref, 0, 40).reshape(H, W)

# --- paving, runoff -------------------------------------------------------
bt = pq.read_table(RAW / "buildings_h.parquet", columns=["wkb", "area"]); bu = to_utm(shapely.from_wkb(np.array([bytes(x) for x in bt["wkb"].to_pylist()], dtype=object)))
ba = np.asarray(bt["area"]); c = shapely.centroid(bu); cx, cy = shapely.get_x(c), shapely.get_y(c)
ci, cj = ((t-cy)/RES).astype(int), ((cx-l)/RES).astype(int); inb = (ci >= 0) & (ci < H) & (cj >= 0) & (cj < W)
bd = np.zeros((H, W)); np.add.at(bd, (ci[inb], cj[inb]), ba[inb])
rd = con.execute(f"select class, wkb from '{RAW}/segments.parquet' where subtype='road' and class not in ('footway','path','steps','track','cycleway','bridleway')").fetchall()
rw = {"motorway": 16, "trunk": 14, "primary": 13, "secondary": 11, "tertiary": 8.5}
rg = to_utm(shapely.from_wkb(np.array([bytes(x[1]) for x in rd], dtype=object)))
rl = np.zeros((H, W))
bx = shapely.box(l, t-H*RES, l+W*RES, t)
for g, (k, _) in zip(rg, rd):
    if not bx.contains(g): continue
    n = max(1, int(g.length // 15)); p = shapely.get_coordinates(shapely.line_interpolate_point(g, np.linspace(0, g.length, n+1)[:-1] + g.length/n/2))
    np.add.at(rl, (((t-p[:, 1])/RES).astype(int).clip(0, H-1), ((p[:, 0]-l)/RES).astype(int).clip(0, W-1)), g.length/n*rw.get(k, 5.5))
paved = nd.uniform_filter(np.clip((bd+rl)/RES**2, 0, 1), 3)
acc = (.25 + .75*paved).ravel()*RES**2
for k in order[::-1]:
    if par[k] >= 0: acc[par[k]] += acc[k]
acc = acc.reshape(H, W)

# --- encroachment per building -------------------------------------------
flag = np.zeros(len(bu), "uint8"); T = shapely.STRtree(bu)
def overlap(polys, bit, share):
    i, j = T.query(polys, predicate="intersects")
    a = shapely.area(shapely.intersection(shapely.make_valid(bu[j]), polys[i])); tot = np.zeros(len(bu)); np.add.at(tot, j, a); flag[tot > share*ba] |= bit
overlap(lakes, 1, .5); overlap(lost, 4, .5)
for g, d in ((dp, DRAIN_BUF["primary"]), (ds_, DRAIN_BUF["secondary"])):
    flag[np.unique(T.query(g, predicate="dwithin", distance=d)[1])] |= 2
    flag[np.unique(T.query(g, predicate="intersects")[1])] |= 8
pq.write_table(pa.table({"e": flag}), RAW / "buildings_flag.parquet")
enc = np.zeros((H, W)); k = inb & ((flag & 11) > 0); np.add.at(enc, (ci[k], cj[k]), ba[k]); enc = nd.gaussian_filter(enc/RES**2, 5)
lostr = nd.gaussian_filter(ras(lost), 2)

# --- score ----------------------------------------------------------------
gb = shapely.union_all(layer("gba_boundary")[1]); inside = ras([gb], at=False) > 0; land = inside & ~water
def rank(x):
    s = np.sort(x[land]); return np.searchsorted(s, x, side="left")/len(s)
S = {"sink": np.clip(nd.gaussian_filter(sink, 1)/1.5, 0, 1), "near_drain_level": np.exp(-hand/3.0), "runoff": rank(nd.maximum_filter(np.log(acc), 3)), "paved": rank(paved), "lost_water": np.clip(lostr, 0, 1)}
score = rank(nd.gaussian_filter(sum(WEIGHTS[k]*S[k] for k in WEIGHTS), .8))
score[~inside] = 0
E8 = np.clip(enc/np.percentile(enc[land & (enc > 1e-4)], 98), 0, 1)

# Sanity check: places widely reported as flooding in 2022-2025, best cell within 250 m.
KNOWN = {"Rainbow Drive Layout": (12.9087, 77.6872), "Sai Layout, Horamavu": (13.0390, 77.6580), "Manyata Tech Park": (13.0455, 77.6205), "Silk Board Junction": (12.9172, 77.6228),
 "Bellandur ORR": (12.9256, 77.6760), "HSR Sector 6": (12.9155, 77.6320), "Koramangala ST Bed": (12.9420, 77.6280), "Varthur": (12.9389, 77.7412), "Yemalur": (12.9460, 77.6800),
 "Kodichikkanahalli": (12.8930, 77.6140), "Anugraha Layout": (12.8965, 77.6165), "Kendriya Vihar, Yelahanka": (13.0950, 77.5960)}
rng = np.random.default_rng(1); li, lj = np.nonzero(land); pick = rng.choice(len(li), 4000)
best = nd.percentile_filter(score, 90, size=17); chk = {}
for n, (la, lo) in KNOWN.items(): x, y = F.transform(lo, la); chk[n] = round(float(best[int((t-y)/RES), int((x-l)/RES)]), 2)
base = best[li[pick], lj[pick]]; auc = float(np.mean([(v > base).mean() + .5*(v == base).mean() for v in chk.values()]))

# --- outputs --------------------------------------------------------------
img = np.stack([score, E8, np.clip(sink/4, 0, 1)]).astype("float32")*255; img[:, ~inside] = 0
mt, mw, mh = calculate_default_transform(UTM, "EPSG:3857", W, H, l, t-H*RES, l+W*RES, t); dst = np.zeros((4, mh, mw), "float32")
for i, x in enumerate([*img, inside.astype("float32")*255]): reproject(x, dst[i], src_transform=tr, src_crs=UTM, dst_transform=mt, dst_crs="EPSG:3857", resampling=Resampling.bilinear)
rgb = np.moveaxis(np.clip(dst[:3], 0, 255).astype("uint8"), 0, -1); rgb[dst[3] < 128] = 0
Image.fromarray(rgb).save(OUT / "water_risk.png", optimize=True)
bl, bb, br, bt_ = transform_bounds("EPSG:3857", "EPSG:4326", *array_bounds(mh, mw, mt))
wf, wg = layer("gba_wards"); wr = []
cp = shapely.points(cx, cy); wt = shapely.STRtree(wg); bi, wi = wt.query(cp, predicate="within")
for i, f in enumerate(wf):
    k = bi[wi == i]; mk = (ras([wg[i]], at=False) > 0) & land; p = f["properties"]
    wr.append({"ward": p.get("ward_name") or p.get("Name") or p.get("name"), "no": p.get("ward_id"), "corp": p.get("Corporation"), "buildings": len(k), "on_drain_buffer": int(((flag[k] & 2) > 0).sum()),
      "over_drain": int(((flag[k] & 8) > 0).sum()), "on_lost_lake": int(((flag[k] & 4) > 0).sum()), "on_lake": int(((flag[k] & 1) > 0).sum()), "waterlogging": round(float(score[mk].mean()), 3) if mk.any() else None, "high_share": round(float((score[mk] > .85).mean()), 3) if mk.any() else None})
meta = {"bounds": [bl, bb, br, bt_], "weights": WEIGHTS, "drain_buffer_m": DRAIN_BUF, "check": {"places": chk, "auc_vs_random": round(auc, 2)},
  "totals": {"buildings": int(len(bi)), "on_drain_buffer": int(((flag & 2) > 0).sum()), "over_drain": int(((flag & 8) > 0).sum()), "on_lost_lake": int(((flag & 4) > 0).sum()), "on_lake": int(((flag & 1) > 0).sum())}, "wards": wr}
(OUT / "water_risk.json").write_text(json.dumps(meta))
print(json.dumps({k: meta[k] for k in ("bounds", "check", "totals")}, indent=1)); print(rgb.shape, sorted(wr, key=lambda w: -(w["waterlogging"] or 0))[:4], wf[0]["properties"].keys())
