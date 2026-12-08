"""Shared by every period of "Bengaluru through time".

Each old map is tied to today's city at places that still exist. All shapes are then in metres east and north of one point, so the periods line up with each other and with the rest of the app.
What a map shows (streets, blocks, walls, lakes, large buildings) is traced from it. Single houses are not on the maps: they are filled in to suit the time and marked as filled in.
"""
import json, math, sys
from pathlib import Path
import numpy as np, shapely
from pyproj import Transformer
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely.geometry import Polygon, LineString, Point, box
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from config import RAW, OUT, UTM  # noqa: E402

Image.MAX_IMAGE_PIXELS = None
LON, LAT = 77.5755, 12.9665  # the point all distances are measured from: the middle of the old town
FWD = Transformer.from_crs("EPSG:4326", UTM, always_xy=True); OX, OY = FWD.transform(LON, LAT)
local = lambda lon, lat: np.column_stack([np.asarray(v) - o for v, o in zip(FWD.transform(lon, lat), (OX, OY))])

class Sheet:
    """A scanned map and the way from its pixels to metres. `points` are [x, y on the scan at `width` pixels, east, north].
    A surveyed plan only needs turning and scaling. A sketch is also bent, gently, so that it meets today's city at every point."""
    def __init__(s, year, width, points, bend=0, name=None):
        s.im = Image.open(RAW / "history" / f"{name or year}.img").convert("RGB"); s.k = s.im.width / width; p = np.array([q[:4] for q in points], float); src, dst = p[:, :2], p[:, 2:]; s.soft = None
        if bend: s.M = np.linalg.lstsq(np.column_stack([src, np.ones(len(src))]), dst, rcond=None)[0]
        else:
            A, b = [], []
            for (x, y), (u, v) in zip(src, dst): A += [[x, y, 1, 0], [-y, x, 0, 1]]; b += [u, v]
            a, c, e, f = np.linalg.lstsq(np.array(A), np.array(b), rcond=None)[0]; s.M = np.array([[a, c], [c, -a], [e, f]])
        r = np.hypot(*(s(src) - dst).T); s.scale = math.sqrt(abs(np.linalg.det(s.M[:2]))); print(year, f"{s.scale:.2f} m per pixel, control points off by {r.mean():.0f} m on average, {r.max():.0f} m at most")
        if bend:
            from scipy.interpolate import RBFInterpolator
            s.soft = RBFInterpolator(src, dst - s(src), kernel="thin_plate_spline", smoothing=bend, degree=1); r = np.hypot(*(s(src) - dst).T); print("  after bending", f"{r.mean():.0f} m on average, {r.max():.0f} m at most")
            for q, e in zip(points, r): print("   ", round(e), "m", q[4] if len(q) > 4 else "")
    def __call__(s, q): q = np.asarray(q, float); o = np.column_stack([q, np.ones(len(q))]) @ s.M; return o if s.soft is None else o + s.soft(q)
    def poly(s, q): return Polygon(s(q)).buffer(0)
    def line(s, q): return LineString(s(q))
    def mask(s, *polys):
        m = Image.new("L", s.im.size)
        for q in polys: ImageDraw.Draw(m).polygon([(x * s.k, y * s.k) for x, y in q], fill=1)
        return np.asarray(m) > 0
    def shapes(s, mask, least, simple=1.2):
        """Outlines of the areas in a mask, in metres, from `least` square metres up."""
        import rasterio.features as rf
        out = []
        for g, v in rf.shapes(mask.astype("uint8"), mask, connectivity=4):
            c = [s(np.array(r) / s.k) for r in g["coordinates"]]; q = Polygon(c[0], [h for h in c[1:] if Polygon(h).area > 40]).buffer(0)
            if q.area >= least: out.append(q.simplify(simple))
        return [p for q in out for p in (q.geoms if q.geom_type == "MultiPolygon" else [q]) if p.area >= least]

disk = lambda r: np.hypot(*np.mgrid[-r:r+1, -r:r+1]) <= r + .3
def opened(free, r):
    """What is left of an area after everything narrower than a disc of this radius is gone: blocks stay, lanes go."""
    d = nd.distance_transform_edt(free) > r; return nd.distance_transform_edt(~d) <= r

class Town:
    """Fills blocks with houses. Nothing overlaps, and nothing leaves its block."""
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.cell = {}; s.out = []
    def near(s, p, r): a, b = int(p[0] // 12), int(p[1] // 12); return [q for i in (-1, 0, 1) for j in (-1, 0, 1) for q in s.cell.get((a + i, b + j), ()) if math.hypot(q[0] - p[0], q[1] - p[1]) < r + q[2]]
    def put(s, inside, x, y, w, d, a, h, kind, room=.94):
        u = np.array([math.cos(a), math.sin(a)]); v = np.array([-u[1], u[0]]); c = np.array([x, y]); P = Polygon([c + u * i * w / 2 + v * j * d / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        if inside is not None and not inside.contains(P.buffer(-.15)): return False
        for q in s.near((x, y), math.hypot(w, d) / 2):
            if q[3].intersection(P).area > (1 - room) * min(P.area, q[3].area): return False
        s.cell.setdefault((int(x // 12), int(y // 12)), []).append((x, y, math.hypot(w, d) / 2, P)); s.out.append([x, y, w, d, a, h, kind]); return True
    def rows(s, block, wide, deep, tall, kinds, rings=3, full=.95, yard=9, setback=.3):
        """Houses wall to wall along the streets, then again behind a yard while there is room."""
        ring = block.buffer(-setback); left = full
        for _ in range(rings):
            for part in (ring.geoms if ring.geom_type == "MultiPolygon" else [ring]):
                if part.is_empty or part.area < 40: continue
                c = np.array(part.exterior.simplify(1.5).coords)[::-1 if part.exterior.is_ccw else 1]
                for p, q in zip(c[:-1], c[1:]):
                    L = math.hypot(*(q - p))
                    if L < 4: continue
                    u = (q - p) / L; n = np.array([u[1], -u[0]]); t = .2
                    while t < L - 3:
                        w, d, h = s.r.uniform(*wide), s.r.uniform(*deep), s.r.uniform(*tall); w = min(w, L - t)
                        if w < wide[0] * .7: break
                        if s.r.random() < left: m = p + u * (t + w / 2) + n * (d / 2); s.put(part, *m, w - .15, d, math.atan2(u[1], u[0]), h, int(s.r.choice(len(kinds), p=np.array(kinds) / sum(kinds))))
                        t += w
            ring = ring.buffer(-(deep[1] + yard)); left *= .8
            if ring.is_empty: break
    def scatter(s, area, gap, wide, deep, tall, kind, turn=None):
        x0, y0, x1, y1 = area.bounds
        for _ in range(int(area.area / gap**2 * 2.2)):
            x, y = s.r.uniform(x0, x1), s.r.uniform(y0, y1)
            if area.contains(Point(x, y)) and not s.near((x, y), gap * .35): s.put(area, x, y, s.r.uniform(*wide), s.r.uniform(*deep), s.r.uniform(0, 3.14) if turn is None else turn + s.r.normal(0, .04), s.r.uniform(*tall), kind, 1)
def plant(rng, area, gap, tall=(5, 11), keep=lambda p: True):
    x0, y0, x1, y1 = area.bounds; n = int((x1 - x0) * (y1 - y0) / gap**2); p = rng.uniform((x0, y0), (x1, y1), (n, 2)); ok = shapely.contains_xy(area, p[:, 0], p[:, 1]); return [[x, y, rng.uniform(*tall)] for x, y in p[ok] if keep((x, y))]

ints = lambda c: [int(round(v * 10)) for q in np.asarray(c)[:, :2] for v in q]
rings = lambda p: [[ints(r.coords[:-1]) for r in (q.exterior, *q.interiors)] for q in (getattr(p, "geoms", None) or [p]) if q.geom_type == "Polygon" and q.area > 1]
def save(year, **d):
    p = OUT / f"history-{year}.json"; d["houses"] = [v for h in d.get("houses", []) for v in (*(int(round(q * 10)) for q in h[:4]), int(round(h[4] * 1000)), int(round(h[5] * 10)), int(h[6]))]; d["trees"] = [int(round(v * 10)) for t in d.get("trees", []) for v in t]
    p.write_text(json.dumps({"year": year, **d}, separators=(",", ":"), ensure_ascii=False)); print(year, "houses", len(d["houses"]) // 7, "trees", len(d["trees"]) // 3, f"{p.stat().st_size / 1e6:.2f} MB")

def streets(disc, wide={"trunk": 12, "primary": 12, "secondary": 10, "tertiary": 9, "residential": 6.5, "unclassified": 7, "living_street": 5.5}, pad=1.2):
    """Today's streets as open ground. The grids laid out before independence are still there, so they also divide the blocks of 1924 and 1955."""
    import duckdb
    x0, y0, x1, y1 = disc.bounds; inv = Transformer.from_crs(UTM, "EPSG:4326", always_xy=True); (a, c), (b, d) = (inv.transform(x + OX, y + OY) for x, y in ((x0, y0), (x1, y1))); out = []
    for cl, w in duckdb.sql(f"SELECT class, wkb FROM '{RAW}/segments.parquet' WHERE subtype='road' AND class IN ({','.join(map(repr, wide))})").fetchall():
        g = shapely.from_wkb(bytes(w)); e = g.bounds
        if e[0] < b and e[2] > a and e[1] < d and e[3] > c: q = shapely.get_coordinates(g); out.append(LineString(local(q[:, 0], q[:, 1])).buffer(wide[cl] / 2 + pad, 2))
    return shapely.union_all(out)
def parts(g, least): return [p for p in (getattr(g, "geoms", None) or [g]) if p.geom_type == "Polygon" and p.area > least]
