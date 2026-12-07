"""Give every building a height and record where that height came from.

height_src: 0 = mapped height, 1 = mapped floor count, 2 = satellite estimate, 3 = default
Writes data/raw/buildings_h.parquet and an accuracy report against mapped buildings.
"""
import json, time
import duckdb, numpy as np, rasterio, shapely
from pyproj import Transformer
from rasterio.features import rasterize
from config import RAW, OUT, UTM

FLOOR = 3.3  # metres per storey, used only where a floor count is mapped
t0 = time.time()
con = duckdb.connect()
d = con.execute(f"""SELECT id, name, subtype, class, height, num_floors, min_height, is_underground, source, wkb
  FROM '{RAW}/buildings.parquet' WHERE coalesce(is_underground,false)=false""").fetchnumpy()
g = shapely.from_wkb(np.array([bytes(x) for x in d["wkb"]], dtype=object))
g = np.where(shapely.is_valid(g), g, shapely.make_valid(g))
tf = Transformer.from_crs("EPSG:4326", UTM, always_xy=True)
u = shapely.transform(g, lambda c: np.column_stack(tf.transform(c[:, 0], c[:, 1])))
area = shapely.area(u); n = len(g); print(n, "buildings", f"{time.time()-t0:.0f}s", flush=True)

# Satellite estimate: 75th percentile of height pixels whose centre is inside the footprint.
sat = np.full(n, np.nan, "float32")
with rasterio.open(RAW / "building_height_2m.tif") as ds:
    H, W, tr = ds.height, ds.width, ds.transform; hgt, pres = ds.read(1), ds.read(2)
lab = np.zeros((H, W), "int32"); step = 2048; tree = shapely.STRtree(u)
for r in range(0, H, step):
    y1 = tr.f + r * tr.e; y0 = tr.f + min(H, r + step) * tr.e
    idx = tree.query(shapely.box(tr.c, y0, tr.c + W * tr.a, y1))
    if len(idx):
        lab[r:r+step] = rasterize(((u[i], int(i) + 1) for i in idx), out_shape=lab[r:r+step].shape,
                                  transform=rasterio.Affine(tr.a, 0, tr.c, 0, tr.e, y1), dtype="int32")
ok = (lab > 0) & (pres > 60) & (hgt > 0)
ids, hv = lab[ok] - 1, hgt[ok].astype("float32") / 2
o = np.lexsort((hv, ids)); ids, hv = ids[o], hv[o]
uid, start, cnt = np.unique(ids, return_index=True, return_counts=True)
sat[uid] = hv[start + np.minimum((cnt * 0.75).astype(int), cnt - 1)]
print("satellite heights", np.isfinite(sat).sum(), f"{time.time()-t0:.0f}s", flush=True)

mh = np.ma.filled(np.ma.asarray(d["height"], "float64"), np.nan)
mf = np.ma.filled(np.ma.asarray(d["num_floors"], "float64"), np.nan)
known = np.where((mh > 2) & (mh < 320), mh, np.where((mf > 0) & (mf < 80), mf * FLOOR, np.nan))
c = np.isfinite(known) & np.isfinite(sat); e = sat[c] - known[c]
rep = {"checked_against": int(c.sum()), "note": "Most references are mapped floor counts x 3.3 m, not surveys.", "bands": []}
for lo, hi in ((0, 10), (10, 20), (20, 40), (40, 400)):
    m = (known[c] >= lo) & (known[c] < hi)
    if m.any(): rep["bands"].append({"from_m": lo, "to_m": hi, "n": int(m.sum()), "median_error_m": round(float(np.median(e[m])), 1), "median_abs_error_m": round(float(np.median(np.abs(e[m]))), 1)})
rep["median_abs_error_m"] = round(float(np.median(np.abs(e))), 1)

src = np.where((mh > 2) & (mh < 320), 0, np.where((mf > 0) & (mf < 80), 1, np.where(np.isfinite(sat), 2, 3))).astype("uint8")
h = np.where(np.isfinite(known), known, np.where(np.isfinite(sat), np.maximum(sat, 3.0), 3.3)).astype("float32")
rep["count"] = n
rep["by_source"] = {k: int((src == i).sum()) for i, k in enumerate(("mapped_height", "mapped_floors", "satellite", "default"))}
(RAW / "height_report.json").write_text(json.dumps(rep, indent=1)); print(json.dumps(rep, indent=1))

import pyarrow as pa, pyarrow.parquet as pq  # noqa: E402
obj = lambda k: pa.array([None if x is None or x is np.ma.masked else str(x) for x in d[k]])
pq.write_table(pa.table({"id": obj("id"), "name": obj("name"), "subtype": obj("subtype"), "class": obj("class"), "source": obj("source"),
  "h": h, "hs": src, "area": area.astype("float32"), "wkb": pa.array(list(shapely.to_wkb(g)), pa.binary())}), RAW / "buildings_h.parquet", compression="zstd")
print(f"done {time.time()-t0:.0f}s")
