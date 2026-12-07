"""Download the Bengaluru window of three open rasters.

- building height: Google Open Buildings 2.5D Temporal v1, 2023 (CC BY 4.0)
- canopy height:   Meta / WRI High Resolution Canopy Height (CC BY 4.0)
- terrain:         Copernicus DEM GLO-30 (free with attribution)
"""
import json, math, sys, urllib.request
import numpy as np, rasterio
from concurrent.futures import ThreadPoolExecutor
from rasterio.enums import Resampling
from rasterio.merge import merge
from rasterio.transform import from_origin
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds, Window
from config import RAW, WEST, SOUTH, EAST, NORTH, UTM

ENV = dict(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MULTIRANGE="YES",
           GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES", GDAL_HTTP_MAX_RETRY="5", GDAL_HTTP_RETRY_DELAY="2",
           VSI_CACHE="TRUE", AWS_NO_SIGN_REQUEST="YES")
BOX = (WEST, SOUTH, EAST, NORTH)
OPT = dict(driver="GTiff", compress="deflate", tiled=True, blockxsize=512, blockysize=512)


def heights(res=2.0):
    out = RAW / "building_height_2m.tif"
    if out.exists(): return print("heights exist")
    l, b, r, t = transform_bounds("EPSG:4326", UTM, *BOX)
    l, b, r, t = math.floor(l/10)*10, math.floor(b/10)*10, math.ceil(r/10)*10, math.ceil(t/10)*10
    W, H = int((r-l)/res), int((t-b)/res)
    url = "https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/3b_EPSG_32643_2023_06_30.json"
    m = json.load(urllib.request.urlopen(url))
    print("bands", [(x.get("id"), x.get("tilesetBandIndex")) for x in m["bands"]])
    jobs = []
    for s in m["tilesets"][0]["sources"]:
        a, d = s["affineTransform"], s["dimensions"]
        x0, y1 = a["translateX"], a["translateY"]; x1, y0 = x0 + d["width"]*.5, y1 - d["height"]*.5
        if x0 < r and x1 > l and y0 < t and y1 > b:
            jobs.append("/vsicurl/" + m["uriPrefix"].replace("gs://", "https://storage.googleapis.com/") + s["uris"][0])
    print(len(jobs), "height tiles intersect")
    acc = np.zeros((2, H, W), "uint8")

    def one(u):
        with rasterio.Env(**ENV), rasterio.open(u) as ds:
            names = list(ds.descriptions)
            B = ds.bounds
            bl, bb, br, bt = max(l, B.left), max(b, B.bottom), min(r, B.right), min(t, B.top)
            w, h = int(round((br-bl)/res)), int(round((bt-bb)/res))
            win = from_bounds(bl, bb, br, bt, ds.transform)
            hi = names.index("building_height")+1 if "building_height" in names else 2
            pi = names.index("building_presence")+1 if "building_presence" in names else 3
            a = ds.read([hi, pi], window=win, out_shape=(2, h, w), resampling=Resampling.average)
            return u, names, ds.count, ds.overviews(1), a.astype("float32"), int(round((t-bt)/res)), int(round((bl-l)/res))
    with ThreadPoolExecutor(8) as ex:
        for i, (u, names, cnt, ov, a, r0, c0) in enumerate(ex.map(one, jobs)):
            if i == 0: print("tile bands", names, cnt, "overviews", ov)
            h, w = a.shape[1:]; h, w = min(h, H-r0), min(w, W-c0)
            s = acc[:, r0:r0+h, c0:c0+w]; a = np.nan_to_num(a[:, :h, :w]) * np.array([2, 250], "float32")[:, None, None]; np.maximum(s, np.clip(a, 0, 255).astype("uint8"), out=s)
            print(f"  {i+1}/{len(jobs)} max h {a[0].max():.1f} max p {a[1].max():.2f}", flush=True)
    with rasterio.open(out, "w", count=2, dtype="uint8", width=W, height=H, crs=UTM, transform=from_origin(l, t, res, res), **OPT) as d:
        d.write(acc); d.update_tags(band1="height_m * 2", band2="presence * 250")
    print("heights", W, H)


def canopy():
    """One file per source tile that touches the area, at native ~1.2 m resolution."""
    x0, y1 = mercator_tile(WEST, SOUTH, 9); x1, y0 = mercator_tile(EAST, NORTH, 9)
    for x in range(x0, x1+1):
        for y in range(y0, y1+1):
            q = "".join(str(((x >> i) & 1) + 2*((y >> i) & 1)) for i in range(8, -1, -1)); out = RAW / f"canopy_{q}.tif"
            if out.exists(): print(q, "exists"); continue
            with rasterio.Env(**ENV), rasterio.open(f"/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{q}.tif") as ds:
                win = from_bounds(*transform_bounds("EPSG:4326", ds.crs, *BOX), ds.transform).round_offsets().round_lengths().intersection(Window(0, 0, ds.width, ds.height))
                H, W = int(win.height), int(win.width); tmp = RAW / f"canopy_{q}.part"
                with rasterio.open(tmp, "w", count=1, dtype="uint8", width=W, height=H, crs=ds.crs, transform=ds.window_transform(win), **OPT) as d:
                    for r in range(0, H, 2048):
                        h = min(2048, H-r); a = np.nan_to_num(ds.read(1, window=Window(win.col_off, win.row_off+r, W, h))); a[a > 60] = 0
                        d.write(np.clip(a, 0, 255).astype("uint8"), 1, window=Window(0, r, W, h))
                tmp.rename(out); print("canopy", q, W, H, flush=True)


def mercator_tile(lon, lat, z):
    return int((lon+180)/360*2**z), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**z)


def dem():
    out = RAW / "dem_30m.tif"
    if out.exists(): return print("dem exists")
    us = [f"/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N{n}_00_E077_00_DEM/Copernicus_DSM_COG_10_N{n}_00_E077_00_DEM.tif" for n in (12, 13)]
    m = 0.05
    with rasterio.Env(**ENV):
        src = [rasterio.open(u) for u in us]
        a, tr = merge(src, bounds=(WEST-m, SOUTH-m, EAST+m, NORTH+m))
        with rasterio.open(out, "w", count=1, dtype="float32", width=a.shape[2], height=a.shape[1], crs="EPSG:4326", transform=tr, **OPT) as d: d.write(a)
    print("dem", a.shape, a.min(), a.max())


for f in (sys.argv[1:] or ["dem", "heights", "canopy"]): globals()[f]()
