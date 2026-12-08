"""Two measured surfaces for the exploded view, as plain bytes: 2 x 256 x 256 uint8 per zoom-13 tile (about 19 m a sample).

- vegetation: median NDVI of clear Sentinel-2 scenes, January to April (Copernicus, free with attribution)
- ground heat: median land surface temperature of clear Landsat 8 and 9 mornings, March to May (USGS, public domain)

0 means no data. Otherwise: ndvi = (v-1)/254*1.2 - 0.2,  deg C = (v-1)/5 + 15

Also one number, floor_per_person. Global population maps (GHS-POP, Meta) were checked and not used as pictures: both put
about 15 people a hectare in Jayanagar and 150 on the airport runway. Only the region's 2025 total is taken from GHS-POP
(European Commission JRC, CC BY 4.0). The app shares it over the floor area of homes.
"""
import collections, gzip, json, urllib.request, warnings
from concurrent.futures import ThreadPoolExecutor
import duckdb, numpy as np, rasterio
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from rasterio.warp import reproject, transform_bounds
from config import RAW, OUT, WEST, SOUTH, EAST, NORTH, UTM

warnings.filterwarnings("ignore", "All-NaN")
YEAR = 2026
ENV = dict(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="5", GDAL_HTTP_RETRY_DELAY="2", VSI_CACHE="TRUE", AWS_NO_SIGN_REQUEST="YES")
BOX = [WEST, SOUTH, EAST, NORTH]
L, B, R, T = transform_bounds("EPSG:4326", UTM, *BOX)


def grid(res):
    l, t = np.floor(L/res)*res, np.ceil(T/res)*res
    return from_origin(l, t, res, res), int((R-l)/res)+1, int((t-B)/res)+1

def post(url, body):
    q = urllib.request.Request(url, json.dumps(body).encode(), {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(q, timeout=90))

def read(url, g, how):
    tr, w, h = g
    with rasterio.Env(**ENV), rasterio.open("/vsicurl/" + url) as s, WarpedVRT(s, crs=UTM, transform=tr, width=w, height=h, resampling=how, nodata=0) as v: return v.read(1)

def keep(name, g, a, **tags):
    with rasterio.open(RAW / name, "w", driver="GTiff", compress="deflate", tiled=True, count=1, dtype="float32", width=g[1], height=g[2], crs=UTM, transform=g[0], nodata=np.nan) as d: d.write(a.astype("float32"), 1); d.update_tags(**tags)


def vegetation():
    g = grid(20)
    f = post("https://earth-search.aws.element84.com/v1/search", {"collections": ["sentinel-2-l2a"], "bbox": BOX, "datetime": f"{YEAR}-01-01T00:00:00Z/{YEAR}-04-30T23:59:59Z", "query": {"eo:cloud_cover": {"lt": 5}}, "limit": 400})["features"]
    days = collections.defaultdict(dict)
    for x in f: days[x["properties"]["datetime"][:10]].setdefault(x["properties"]["grid:code"], x)
    best = sorted(days, key=lambda d: (-len(days[d]), d))[:7]; print("sentinel-2 days", {d: len(days[d]) for d in best}, flush=True)
    def day(d):
        out = np.full((g[2], g[1]), np.nan, "float32")
        for x in days[d].values():
            a = x["assets"]; off = 0 if x["properties"].get("earthsearch:boa_offset_applied") else 1000
            red, nir = (read(a[k]["href"], g, Resampling.average).astype("float32") for k in ("red", "nir")); scl = read(a["scl"]["href"], g, Resampling.nearest)
            ok = (red > 0) & (nir > 0) & np.isin(scl, (4, 5, 6, 7)); red, nir = np.maximum(red-off, 1), np.maximum(nir-off, 1)
            out = np.where(ok, (nir-red)/(nir+red), out)
        print(" ", d, f"{np.isfinite(out).mean():.0%} clear", flush=True); return out
    with ThreadPoolExecutor(4) as ex: s = np.stack(list(ex.map(day, best)))
    keep("ndvi_20m.tif", g, np.nanmedian(s, 0), days=",".join(best))


def heat():
    g = grid(30)
    f = post("https://planetarycomputer.microsoft.com/api/stac/v1/search", {"collections": ["landsat-c2-l2"], "bbox": BOX, "datetime": f"{YEAR}-03-01T00:00:00Z/{YEAR}-05-31T23:59:59Z", "query": {"eo:cloud_cover": {"lt": 25}, "platform": {"in": ["landsat-8", "landsat-9"]}}, "limit": 100})["features"]
    tok = json.load(urllib.request.urlopen("https://planetarycomputer.microsoft.com/api/sas/v1/token/landsat-c2-l2", timeout=60))["token"]
    days = collections.defaultdict(list); [days[x["properties"]["datetime"][:10]].append(x) for x in f if "lwir11" in x["assets"]]
    days = {d: v for d, v in days.items() if len(v) > 1}  # the pass that covers both districts; its neighbours only clip an edge
    print("landsat days", {d: len(v) for d, v in days.items()}, flush=True)
    def day(d):
        out = np.full((g[2], g[1]), np.nan, "float32")
        for x in days[d]:
            st, qa = (read(x["assets"][k]["href"] + "?" + tok, g, Resampling.nearest) for k in ("lwir11", "qa_pixel"))
            ok = (st > 0) & (qa > 0) & ((qa & 0b11111) == 0)  # no fill, dilated cloud, cirrus, cloud or shadow
            out = np.where(ok, st*0.00341802+149-273.15, out)
        print(" ", d, f"{np.isfinite(out).mean():.0%} clear, median {np.nanmedian(out):.1f} C", flush=True); return out
    with ThreadPoolExecutor(4) as ex: s = np.stack(list(ex.map(day, sorted(days))))
    # Days differ by weather. Compare each pixel with its own day's middle, then add the typical day back.
    mid = np.nanmedian(s.reshape(len(s), -1), 1); keep("heat_30m.tif", g, np.nanmedian(s-mid[:, None, None], 0)+np.median(mid), days=",".join(sorted(days)))


def people():
    name = "GHS_POP_E2025_GLOBE_R2023A_4326_3ss_V1_0_R8_C26"; url = f"https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2025_GLOBE_R2023A_4326_3ss/V1-0/tiles/{name}.zip"; z = RAW / f"{name}.zip"
    if not z.exists():  # one connection is slow, so fetch it in pieces
        size, step = int(urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60).headers["Content-Length"]), 4 << 20
        def piece(o):
            for _ in range(6):
                try:
                    d = urllib.request.urlopen(urllib.request.Request(url, headers={"Range": f"bytes={o}-{min(size, o+step)-1}"}), timeout=180).read()
                    if len(d) == min(size, o+step)-o: return d
                except OSError as e: print("  retry", o, e, flush=True)
            raise SystemExit("The population file could not be downloaded. Run this step again later.")
        with ThreadPoolExecutor(12) as ex, open(f"{z}.part", "wb") as f: [f.write(d) for d in ex.map(piece, range(0, size, step))]
        z.with_name(z.name + ".part").rename(z)
    with rasterio.open(f"/vsizip/{z}/{name}.tif") as s:
        w = s.window(*BOX).round_offsets().round_lengths(); a = s.read(1, window=w).astype("float32"); a[(a == s.nodata) | (a < 0)] = 0
    c = duckdb.connect(); c.execute("INSTALL spatial; LOAD spatial")
    c.execute(f"""CREATE TABLE other AS SELECT ST_GeomFromWKB(wkb) g FROM '{RAW}/land_use.parquet' WHERE ST_Dimension(ST_GeomFromWKB(wkb))=2 AND (subtype IN ('education','medical','military','religious') OR class IN ('industrial','commercial','retail','airport','works','quarry'))""")
    floor = c.execute(f"""SELECT sum(fa) FROM (SELECT ST_Centroid(ST_GeomFromWKB(wkb)) g, area*greatest(1, round(h/3.2)) fa FROM '{RAW}/buildings_h.parquet' WHERE coalesce(subtype,'residential')='residential') b WHERE NOT EXISTS (SELECT 1 FROM other o WHERE ST_Contains(o.g, b.g))""").fetchall()[0][0]
    r = {"people": int(a.sum()), "home_floor_m2": int(floor), "floor_per_person": round(floor/float(a.sum()), 1)}; print(r); (RAW / "people.json").write_text(json.dumps(r))


for name, fn in (("ndvi_20m.tif", vegetation), ("heat_30m.tif", heat), ("people.json", people)): print(name, "exists") if (RAW / name).exists() else fn()

Z, n, M = 13, 2**13, 20037508.342789244; px = 2*M/n/256; e7 = lambda v: int(v*1e7)
tx = lambda lo: int((lo+180)/360*n); ty = lambda la: int((1-np.arcsinh(np.tan(np.radians(la)))/np.pi)/2*n)
x0, x1, y0, y1 = tx(WEST), tx(EAST), ty(NORTH), ty(SOUTH); W, H = (x1-x0+1)*256, (y1-y0+1)*256; tr = from_origin(-M+x0*256*px, M-y0*256*px, px, px)

def warp(name, how, fill=np.nan):
    with rasterio.open(RAW / name) as s: d = np.full((H, W), fill, "float32"); reproject(s.read(1), d, src_transform=s.transform, src_crs=s.crs, src_nodata=s.nodata, dst_transform=tr, dst_crs="EPSG:3857", dst_nodata=fill, resampling=how); return d, s.tags()
byte = lambda v: np.where(np.isfinite(v), np.clip(np.round(v)+1, 1, 255), 0).astype("uint8")
nd, t1 = warp("ndvi_20m.tif", Resampling.bilinear); ht, t2 = warp("heat_30m.tif", Resampling.cubic)
bands = np.stack([byte((nd+.2)/1.2*254), byte((ht-15)*5)]); part = OUT / "analysis.pmtiles.part"
meta = {"name": "Bengaluru vegetation and ground heat", "ndvi_days": t1["days"], "heat_days": t2["days"], **json.loads((RAW / "people.json").read_text())}
with open(part, "wb") as f:
    w = Writer(f)
    for tid, x, y in sorted((zxy_to_tileid(Z, x, y), x, y) for x in range(x0, x1+1) for y in range(y0, y1+1)):
        r, c = (y-y0)*256, (x-x0)*256; w.write_tile(tid, gzip.compress(bands[:, r:r+256, c:c+256].tobytes(), 9, mtime=0))
    w.finalize({"tile_type": TileType.UNKNOWN, "tile_compression": Compression.GZIP, "min_lon_e7": e7(WEST), "min_lat_e7": e7(SOUTH), "max_lon_e7": e7(EAST), "max_lat_e7": e7(NORTH), "center_zoom": Z, "center_lon_e7": e7(77.5946), "center_lat_e7": e7(12.9716)}, meta)
part.replace(OUT / "analysis.pmtiles"); q = lambda a: np.round(np.nanpercentile(a, (2, 25, 50, 75, 98)), 2).tolist()
print("ndvi", q(nd), "heat", q(ht), "missing", [f"{(b == 0).mean():.2%}" for b in bands], (OUT / "analysis.pmtiles").stat().st_size/1e6, "MB")
