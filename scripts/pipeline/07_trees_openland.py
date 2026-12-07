"""Individual trees from 1 m canopy height, and ground with nothing mapped on it."""
import json, math
import duckdb, numpy as np, pyarrow as pa, pyarrow.parquet as pq, rasterio, shapely
from pyproj import Transformer
from rasterio.features import rasterize, shapes
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy import ndimage as nd
from config import RAW, UTM

F = Transformer.from_crs("EPSG:4326", UTM, always_xy=True); con = duckdb.connect()
to_utm = lambda g: shapely.transform(g, lambda c: np.column_stack(F.transform(c[:, 0], c[:, 1])))
load = lambda q: to_utm(shapely.make_valid(shapely.from_wkb(np.array([bytes(x[0]) for x in con.execute(q).fetchall()], dtype=object))))
gj = lambda n: to_utm(shapely.make_valid(shapely.force_2d(np.array([shapely.geometry.shape(f["geometry"]) for f in json.loads((RAW / f"{n}.geojson").read_text())["features"] if f.get("geometry")]))))

with rasterio.open(RAW / "building_height_2m.tif") as ds: tr, W, H = ds.transform, ds.width, ds.height; pres = ds.read(2)
res = tr.a
def ras(g):
    out = np.zeros((H, W), "uint8"); T = shapely.STRtree(g)
    for r in range(0, H, 2048):
        y1 = tr.f + r*tr.e; h = min(2048, H-r); i = T.query(shapely.box(tr.c, y1-h*res, tr.c+W*res, y1))
        if len(i): out[r:r+h] = rasterize(((g[k], 1) for k in i), out_shape=(h, W), transform=rasterio.Affine(res, 0, tr.c, 0, -res, y1), dtype="uint8", all_touched=True)
    return out.astype(bool)
bld = ras(load(f"select wkb from '{RAW}/buildings_h.parquet'")); print("buildings rasterised", flush=True)

# ---- trees: local maxima of canopy height, spacing grows with height
with rasterio.open(RAW / "canopy_1m.tif") as ds:
    can = np.zeros((H*2, W*2), "uint8"); reproject(rasterio.band(ds, 1), can, dst_transform=from_origin(tr.c, tr.f, 1, 1), dst_crs=UTM, resampling=Resampling.nearest)
X, Y, Z = [], [], []
for r in range(0, H*2, 4096):
    a = can[max(0, r-16):r+4112].astype("float32"); off = r-max(0, r-16)
    s = nd.gaussian_filter(a, .8); pk = np.zeros(a.shape, bool)
    for lo, hi, w in ((3.5, 7, 5), (7, 12, 7), (12, 60, 11)): pk |= (s >= lo) & (s < hi) & (s == nd.maximum_filter(s, size=w))
    pk &= ~np.repeat(np.repeat(bld[max(0, r-16)//2:(r+4112)//2], 2, 0), 2, 1)[:a.shape[0], :a.shape[1]]
    i, j = np.nonzero(pk); k = (i >= off) & (i < off+4096); i, j = i[k], j[k]
    X.append(tr.c+j+.5); Y.append(tr.f-(i+r-off)-.5); Z.append(nd.maximum_filter(a, 3)[i, j])
X, Y, Z = map(np.concatenate, (X, Y, Z)); lon, lat = Transformer.from_crs(UTM, "EPSG:4326", always_xy=True).transform(X, Y)
pq.write_table(pa.table({"lon": lon, "lat": lat, "h": Z.astype("uint8")}), RAW / "trees.parquet", compression="zstd"); print("trees", len(X), np.percentile(Z, [5, 50, 95]), flush=True)
canopy2 = can.reshape(H, 2, W, 2).max((1, 3)) >= 4; del can

# ---- open land: inside GBA, at least 4 m from anything mapped, outside protected or committed land
roads = con.execute(f"select class, wkb from '{RAW}/segments.parquet' where subtype in ('road','rail')").fetchall()
rw = {"motorway": 15, "trunk": 12, "primary": 10, "secondary": 8, "tertiary": 6, "standard_gauge": 15, "subway": 12, "footway": 2, "path": 2, "steps": 2}
rg = to_utm(shapely.from_wkb(np.array([bytes(x[1]) for x in roads], dtype=object))); rb = shapely.buffer(rg, [rw.get(k, 4.5) for k, _ in roads], quad_segs=2)
def lake_buffer(ac): return 0 if ac <= .05 else 3 if ac <= 1 else 6 if ac <= 10 else 12 if ac <= 25 else 24 if ac <= 100 else 30
lk = np.concatenate([gj("lakes"), load(f"select wkb from '{RAW}/water.parquet' where subtype in ('lake','reservoir','pond','water','river')")])
lk = shapely.buffer(lk, 30)  # 30 m is the pre-amendment rule and the amended maximum, so this is the cautious line
dr = np.concatenate([shapely.buffer(gj("drains_primary"), 30), shapely.buffer(gj("drains_secondary"), 15), shapely.buffer(load(f"select wkb from '{RAW}/water.parquet' where subtype in ('canal','stream')"), 10)])
res_lu = load(f"""select wkb from '{RAW}/land_use.parquet' where subtype in ('park','recreation','education','medical','religious','cemetery','military','golf','protected','entertainment','resource_extraction','landfill')
  or class in ('garden','grass','railway','aerodrome','airfield','runway','pitch','playground','village_green','plaza','dog_park','military','zoo','stadium')""")
wood = load(f"select wkb from '{RAW}/land.parquet' where subtype in ('forest','wetland')")
air = load(f"select wkb from '{RAW}/infrastructure.parquet' where subtype in ('airport','aerialway') or class in ('runway','taxiway','apron','parking','airport')")
blocked = nd.binary_dilation(bld, iterations=2) | (pres > 90)
for n, g in (("roads", rb), ("lakes", lk), ("drains", dr), ("land use", res_lu), ("wood", wood), ("air", air)): blocked |= ras(g); print(" blocked after", n, f"{blocked.mean():.3f}", flush=True)
free = ~blocked & ras(np.array([shapely.union_all(gj("gba_boundary"))])) & ~nd.binary_opening(canopy2, iterations=2)
free = nd.binary_opening(free, structure=np.ones((4, 4)))  # at least 8 m across
lab, n = nd.label(free); sz = np.bincount(lab.ravel())*res*res; keep = sz >= 120; keep[0] = False; lab[~keep[lab]] = 0
G, A = [], []
for g, v in shapes(lab.astype("int32"), mask=lab > 0, transform=tr): G.append(shapely.geometry.shape(g)); A.append(sz[int(v)])
G = shapely.make_valid(shapely.simplify(np.array(G), 1.6)); Bk = Transformer.from_crs(UTM, "EPSG:4326", always_xy=True)
G = shapely.transform(G, lambda c: np.column_stack(Bk.transform(c[:, 0], c[:, 1])))
pq.write_table(pa.table({"area": np.array(A, "float32"), "wkb": pa.array(list(shapely.to_wkb(G)), pa.binary())}), RAW / "openland.parquet", compression="zstd")
print("open parcels", len(G), "total km2", sum(A)/1e6)
