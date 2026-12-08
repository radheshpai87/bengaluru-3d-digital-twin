"""The whole city in 1985, 2000, 2015 and today, with today's real buildings.

Satellites have recorded since 1985 when each 30 m of ground was first built on (World Settlement Footprint Evolution, DLR, CC BY 4.0). Today's buildings are put on that clock.
It says when the land was built on, not when each building went up: shapes are today's, and the app caps heights in earlier years at what was usual then.

history-growth.json  lakes, metro, names, and where each piece lies in the files below
history-far.bin      the buildings that show from far away, always loaded
history-near.bin     all other buildings and the trees, in pieces of 2 km, then a picture of the streets of each piece. Read in ranges
history-land.webp    open land: fields, woods, lakes and the old main roads
history-city.webp    the same ground today, with every street, roof and tree painted on
history-since.png    the year each spot was first built on
Each building is 8 numbers of 16 bits: east, north, length, depth, height (all in 0.1 m), angle (65536 = half a turn), year, colour.
"""
import hashlib, io, duckdb, rasterio
from multiprocessing import get_context
from common import *
Pool = get_context("fork").Pool  # the pieces share the shapes already loaded

R, NOW, TILE, BLOCK, FAR, TOP = 17000, 2023, 1000, 2, 4000, 42000; C = local([77.6050], [12.9700])[0]; O = C - R; disc = Point(C).buffer(R, 128); SUN = np.array([.78, .36]) / .8
TONES = ["#ebe6da", "#ded8cb", "#d3cec4", "#c9c6be", "#f0ebdf", "#e7d8c1", "#dbc7ab", "#e2d0c3", "#cbbba4", "#b3694d", "#a65d45", "#8da7b6", "#a7b6ae", "#b8bcbc", "#adbfc7", "#93a8b2"]; rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
ROOF = np.array([rgb(c) if 9 <= i <= 13 else [v * .72 + g * .28 for v, g in zip(rgb(c), (168, 163, 154))] for i, c in enumerate(TONES)]).astype(int)
FIELD = ["#b9c08a", "#adb97c", "#c6c093", "#a1b071", "#c0b484", "#b4b58c"]; GREEN, WOOD, WATER, LAWN, PAVED = "#93ad6c", "#7c9a5c", "#5d93a3", "#a3b57e", "#c3b8a3"
WIDE = {"motorway": 22, "trunk": 20, "primary": 16, "secondary": 13, "tertiary": 10, "residential": 6.5, "unclassified": 7, "living_street": 5.5, "service": 4}

def boxes(g):
    """Each outline as one box, or as a few when it is far from a rectangle: centre, length, depth, angle, and which outline it came from."""
    q = shapely.oriented_envelope(g); c = shapely.get_coordinates(shapely.get_exterior_ring(q)).reshape(-1, 5, 2); e = c[:, 1] - c[:, 0]; f = c[:, 2] - c[:, 1]; w, d = np.hypot(*e.T), np.hypot(*f.T); a = np.arctan2(e[:, 1], e[:, 0]); m = c[:, :4].mean(1); fill = shapely.area(g) / np.maximum(w * d, .1); src = np.arange(len(g)); odd = (fill < .78) & (shapely.area(g) > 260); k = np.sqrt(np.clip(fill, .3, 1)); out = [np.column_stack([m, w * k, d * k, a, src])[~odd]]
    for i in np.flatnonzero(odd):
        t = shapely.affinity.rotate(g[i], -a[i], origin=(0, 0), use_radians=True); todo, n, cs, sn = [(t, 0)], 0, math.cos(a[i]), math.sin(a[i])
        while todo:
            p, lv = todo.pop()
            for p in parts(p, 12):
                x0, y0, x1, y1 = p.bounds; u, v = x1 - x0, y1 - y0
                if p.area > .84 * u * v or lv >= 4:
                    k2 = math.sqrt(min(1, p.area / (u * v))); x, y = (p.centroid.x, p.centroid.y) if k2 < .9 else ((x0 + x1) / 2, (y0 + y1) / 2); out.append(np.array([[x * cs - y * sn, x * sn + y * cs, u * k2, v * k2, a[i], i]])); continue
                todo += [(p.intersection(h), lv + 1) for h in ((box(x0, y0, (x0 + x1) / 2, y1), box((x0 + x1) / 2, y0, x1, y1)) if u > v else (box(x0, y0, x1, (y0 + y1) / 2), box(x0, (y0 + y1) / 2, x1, y1)))]
    return np.vstack(out)
def moved(wkb): g = shapely.from_wkb([bytes(w) for w in wkb]); return shapely.transform(g, lambda p: local(p[:, 0], p[:, 1]))
def job(wkb): g = moved(wkb); return boxes(np.array([max(shapely.get_parts(q), key=lambda p: p.area) if q.geom_type != "Polygon" else q for q in g]))

def canvas(x0, y0, side, n): im = Image.new("RGB", (n, n)); k = n / side; return im, ImageDraw.Draw(im), k, lambda c: [tuple(q) for q in np.column_stack([(c[:, 0] - x0) * k, n - (c[:, 1] - y0) * k])]
def land(d, at, k, rng):
    """Fields that follow no survey, then the woods, parks and lakes that do."""
    for x in np.arange(O[0] - 600, O[0] + 2 * R + 600, 620):
        for y in np.arange(O[1] - 600, O[1] + 2 * R + 600, 620):
            t = rng.uniform(0, 1.5); u, v = np.array([math.cos(t), math.sin(t)]), np.array([-math.sin(t), math.cos(t)]); w, h = rng.uniform(70, 140), rng.uniform(45, 95)
            for i in np.arange(-480, 480, w):
                for j in np.arange(-480, 480, h): p = np.array([x, y]) + u * (i + rng.uniform(-6, 6)) + v * j; d.polygon(at(np.array([p, p + u * (w - 3), p + u * (w - 3) + v * (h - 3), p + v * (h - 3)])), fill=FIELD[rng.integers(6)])
def shapes(d, at, g, fill):
    for p in parts(g, 1):
        d.polygon(at(shapely.get_coordinates(p.exterior)), fill=fill)
def lines(d, at, k, L, pick, colour, more=0, least=1):
    for g, c, _ in L:
        if pick(c): d.line(at(g), fill=colour, width=max(least, round((WIDE[c] + more) * k)), joint="curve")
def corners(b): u = np.column_stack([np.cos(b[:, 4]), np.sin(b[:, 4])]); v = np.column_stack([-u[:, 1], u[:, 0]]); return np.stack([b[:, :2] + u * (s * b[:, 2:3] / 2) + v * (t * b[:, 3:4] / 2) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1)

def detail(a):
    """The streets, yards and lawns of one 2 km piece, without the buildings, which stand on it in 3D."""
    (bx, by), b, L, T, base = a; side = TILE * BLOCK; x0, y0 = O + np.array([bx, by]) * side; im = base.resize((4096, 4096), Image.BICUBIC); d = ImageDraw.Draw(im); k = 4096 / side; at = lambda c: [tuple(q) for q in np.column_stack([(c[:, 0] - x0) * k, 4096 - (c[:, 1] - y0) * k])]
    yard = b.copy(); yard[:, 2:4] += 7; rng = np.random.default_rng(bx * 99 + by)
    for q in corners(yard): d.polygon(at(q), fill=PAVED)
    green = box(x0, y0, x0 + side, y0 + side); shapes(d, at, PARK.intersection(green), LAWN); shapes(d, at, WOODS.intersection(green), GREEN); shapes(d, at, LAKE.intersection(green), WATER)
    lines(d, at, k, L, lambda c: True, "#b7aa92", 3); lines(d, at, k, L, lambda c: c in ("residential", "unclassified", "living_street", "service"), "#938f88"); lines(d, at, k, L, lambda c: c in ("motorway", "trunk", "primary", "secondary", "tertiary"), "#85837f"); lines(d, at, k, [q for q in L if q[1] in ("trunk", "primary", "motorway")], lambda c: True, "#cfc9b8", -WIDE["primary"] + 1)
    for x, y, h in T: r = h * .34 * k; X, Y = (x - x0) * k, 4096 - (y - y0) * k; d.ellipse((X - r, Y - r, X + r, Y + r), fill="#8f9c6c")
    for q in corners(b): d.polygon(at(q), fill="#9d9484")
    f = io.BytesIO(); im.resize((2048, 2048), Image.LANCZOS).save(f, "WEBP", quality=52, method=5); return f.getvalue()

if __name__ == "__main__":
    inv = Transformer.from_crs(UTM, "EPSG:4326", always_xy=True); (a0, b0), (a1, b1) = (inv.transform(*(np.array([OX, OY]) + C + s * R * 1.01)) for s in (-1, 1))
    g = duckdb.sql(f"SELECT wkb, h, area FROM '{RAW}/buildings_h.parquet' WHERE area > 9").fetchnumpy(); c = shapely.get_coordinates(shapely.centroid(shapely.from_wkb([bytes(w) for w in g["wkb"]]))); p = local(c[:, 0], c[:, 1]); ok = np.hypot(*(p - C).T) < R - 40; c, wkb, h, area = c[ok], g["wkb"][ok], g["h"][ok].astype(float), g["area"][ok].astype(float)
    with rasterio.open(RAW / "history" / "WSFevolution_v1_76_12.tif") as d: W, T = d.read(1), d.transform
    when = lambda lon, lat: W[((lat - T.f) / T.e).astype(int), ((lon - T.c) / T.a).astype(int)].astype(int); y = when(c[:, 0], c[:, 1]); y = np.where(y == 0, NOW, np.maximum(y, 1985)); print(len(y), "buildings", {k: f"{(y <= k).mean():.0%}" for k in (1985, 2000, 2015)})
    with Pool() as pool:
        cut = np.array_split(np.arange(len(wkb)), 160); got = pool.map(job, [wkb[i] for i in cut]); B = np.vstack([np.column_stack([b[:, :5], b[:, 5] + i[0]]) for b, i in zip(got, cut)])
    s = B[:, 5].astype(int); H, Y, A = h[s], y[s], area[s]; rng = np.random.default_rng(4); u = rng.random(len(h))[s]; pick = lambda l: np.array(l)[(u * 997 % 1 * len(l)).astype(int)]
    tone = pick([0, 0, 1, 1, 2, 3, 4, 4, 5, 6, 7, 8]); tone = np.where((H < 8) & (A < 400) & (u < np.where(Y <= 1985, .24, .07)), pick([9, 10]), tone); tone = np.where((A > 900) & (H < 16) & (u < .62), pick([11, 12, 13, 13, 13]), tone); tone = np.where((H > 34) & (u < .45), pick([14, 15]), tone); B = np.column_stack([B[:, :5], H, Y, tone]); print(len(B), "boxes")
    # ---- what is drawn from far, and the pieces for near
    rank = H**1.4 * np.sqrt(B[:, 2] * B[:, 3]); far = np.zeros(len(B), bool); far[np.argsort(-rank)[:TOP]] = True; print("far: from", H[far].min(), "m up, median", np.median(H[far]))
    def pack(b, o): return np.column_stack([(b[:, :2] - o) * 10, b[:, 2:4] * 10, b[:, 5] * 10, (b[:, 4] % math.pi) / math.pi * 65535, b[:, 6], b[:, 7]]).round().clip(0, 65535).astype("<u2").tobytes()
    cell = lambda b, q: np.floor((b[:, :2] - O) / q).astype(int); fb, sectors = io.BytesIO(), []; F, fc = B[far], cell(B[far], FAR)
    for i, j in sorted({tuple(q) for q in fc}): m = (fc == (i, j)).all(1); b = F[m]; b = b[np.argsort(-b[:, 5])]; sectors.append([int(i), int(j), len(b), int(b[:, 5].max() + 1)]); fb.write(pack(b, O + np.array([i, j]) * FAR))
    (OUT / "history-far.bin").write_bytes(fb.getvalue())
    def ground(sql, least): return [q for w, in duckdb.sql(sql).fetchall() for e in [shapely.from_wkb(bytes(w))] for k in (getattr(e, "geoms", None) or [e]) if k.geom_type == "Polygon" for q in [Polygon(local(*shapely.get_coordinates(k.exterior).T))] if q.area > least and disc.intersects(q)]
    LAKE = shapely.union_all(ground(f"SELECT wkb FROM '{RAW}/water.parquet' WHERE subtype NOT IN ('canal','stream','physical','ocean') AND class<>'wastewater'", 3000)).simplify(3); PARK = shapely.union_all(ground(f"SELECT wkb FROM '{RAW}/land_use.parquet' WHERE subtype IN ('park','recreation','golf') OR class IN ('garden','pitch')", 1500)).simplify(3).difference(LAKE); WOODS = shapely.union_all(ground(f"SELECT wkb FROM '{RAW}/land.parquet' WHERE subtype='forest'", 8000)).simplify(4).difference(LAKE)
    L = []
    for nm, cl, w in duckdb.sql(f"SELECT coalesce(name,''), class, wkb FROM '{RAW}/segments.parquet' WHERE subtype='road' AND class IN ({','.join(map(repr, WIDE))})").fetchall():
        q = shapely.get_coordinates(shapely.from_wkb(bytes(w)))
        if q[:, 0].max() < a0 or q[:, 0].min() > a1 or q[:, 1].max() < b0 or q[:, 1].min() > b1: continue
        low = nm.lower(); L.append((local(q[:, 0], q[:, 1]), cl, 2007 if "nice" in low.split() or "nandi infra" in low else 2010 if "electronic city flyover" in low or "elevated tollway" in low else 2002 if "outer ring" in low else 0))
    t = duckdb.sql(f"SELECT lon, lat, h FROM '{RAW}/trees.parquet' WHERE h > 4 AND lon BETWEEN {a0} AND {a1} AND lat BETWEEN {b0} AND {b1}").fetchnumpy(); X = np.column_stack([local(t["lon"], t["lat"]), t["h"].astype(float)]); X = X[np.hypot(*(X[:, :2] - C).T) < R - 30]; X = X[rng.permutation(len(X))]; print(len(L), "streets,", len(X), "trees")
    # ---- the two pictures of the whole circle
    N = 8192; im, d, k, at = canvas(*O, 2 * R, N); land(d, at, k, rng); shapes(d, at, WOODS, WOOD); shapes(d, at, PARK, GREEN); shapes(d, at, LAKE, WATER); sp = rng.permutation(len(X))[:len(X) // 7]; a = np.asarray(im).copy(); px = ((X[sp, 0] - O[0]) * k).astype(int), (N - 1 - (X[sp, 1] - O[1]) * k).astype(int); a[px[1], px[0]] = rgb("#7f9558"); open_land = Image.fromarray(a); d = ImageDraw.Draw(open_land); lines(d, at, k, [q for q in L if q[2] == 0 and q[1] in ("trunk", "primary")], lambda c: True, "#d6c9a8", 0, 2); open_land.resize((2048, 2048), Image.LANCZOS).save(OUT / "history-land.webp", quality=72, method=6)
    im = Image.fromarray(a); d = ImageDraw.Draw(im); yard = B[~far].copy(); yard[:, 2:4] += 9; hit = np.zeros((N, N), bool)
    for q in corners(B[:, :5] + np.array([0, 0, 9, 9, 0])): d.polygon(at(q), fill=PAVED)
    shapes(d, at, PARK, GREEN); shapes(d, at, LAKE, WATER); lines(d, at, k, L, lambda c: c in ("residential", "unclassified", "living_street", "service"), "#a39e94"); a = np.asarray(im).copy(); px = ((X[:, 0] - O[0]) * k).astype(int), (N - 1 - (X[:, 1] - O[1]) * k).astype(int); a[px[1], px[0]] = np.array([rgb(q) for q in ("#78925a", "#869d63", "#6c8850")])[rng.integers(3, size=len(X))]; im = Image.fromarray(a); d = ImageDraw.Draw(im)
    lines(d, at, k, L, lambda c: c in ("motorway", "trunk", "primary", "secondary", "tertiary"), "#8d8a85", 0, 2); P = corners(B); lift = (B[:, 5:6] * SUN * .8)[:, None, :]; o = np.argsort(B[:, 5])
    for q in (P + lift)[o]: d.polygon(at(q), fill="#8a8274")
    for q, n in zip(P[o], B[o, 7].astype(int)): d.polygon(at(q), fill=tuple(ROOF[n]))
    im.resize((4096, 4096), Image.LANCZOS).save(OUT / "history-city.webp", quality=58, method=6)
    M = 2048; xs = O[0] + (np.arange(M) + .5) * 2 * R / M; ys = O[1] + 2 * R - (np.arange(M) + .5) * 2 * R / M; gx, gy = np.meshgrid(xs, ys); lo, la = inv.transform(gx + OX, gy + OY); S = when(lo.ravel(), la.ravel()).reshape(M, M); S = np.where(S == 0, 0, np.maximum(S, 1985)); near = nd.distance_transform_edt(S == 0, return_indices=True); S = np.where(near[0] <= 2.5, S[tuple(near[1])], NOW); m = Image.fromarray(((S - 1985) * 6).astype("uint8")); d = ImageDraw.Draw(m); k = M / (2 * R); at2 = lambda c: [tuple(q) for q in np.column_stack([(c[:, 0] - O[0]) * k, M - (c[:, 1] - O[1]) * k])]
    for q, cl, yr in L:
        if cl in ("trunk", "primary", "motorway"): d.line(at2(q), fill=max(0, (yr or 1985) - 1985) * 6, width=3)
    m.save(OUT / "history-since.png", optimize=True)
    # ---- pieces of 2 km
    NB = B[~far]; nc, tc = cell(NB, TILE), cell(X, TILE); order = {}
    for n, q in enumerate(map(tuple, nc)): order.setdefault(q, []).append(n)
    trees = {}
    for n, q in enumerate(map(tuple, tc)): trees.setdefault(q, []).append(n)
    boxn = [(q[:, 0].min(), q[:, 0].max(), q[:, 1].min(), q[:, 1].max()) for q, _, _ in L]; boxn = np.array(boxn); ab = cell(B, TILE * BLOCK); blocks, jobs = [], []; small = Image.open(OUT / "history-land.webp").convert("RGB"); side = TILE * BLOCK; kk = small.width / (2 * R)
    for bx in range(2 * R // side):
        for by in range(2 * R // side):
            x0, y0 = O + np.array([bx, by]) * side
            if not disc.intersects(box(x0, y0, x0 + side, y0 + side)): continue
            hit = (boxn[:, 0] < x0 + side + 30) & (boxn[:, 1] > x0 - 30) & (boxn[:, 2] < y0 + side + 30) & (boxn[:, 3] > y0 - 30); tr = [n for i in (0, 1) for j in (0, 1) for n in trees.get((bx * 2 + i, by * 2 + j), [])]
            jobs.append(((bx, by), B[(ab == (bx, by)).all(1)][:, :5], [L[n] for n in np.flatnonzero(hit)], X[tr], small.crop([round(v) for v in ((x0 - O[0]) * kk, small.height - (y0 + side - O[1]) * kk, (x0 + side - O[0]) * kk, small.height - (y0 - O[1]) * kk)])))
    with Pool(8) as pool: pics = pool.map(detail, jobs, chunksize=2)
    with open(OUT / "history-near.bin", "wb") as f:
        for ((bx, by), *_), pic in zip(jobs, pics):
            at0, cells, raw, traw = f.tell(), [], b"", b""
            for i in (0, 1):
                for j in (0, 1):
                    q = (bx * 2 + i, by * 2 + j); o = O + np.array(q) * TILE; b = NB[order.get(q, [])]; b = b[np.argsort(-b[:, 5]**1.4 * np.sqrt(b[:, 2] * b[:, 3]))] if len(b) else b; t = X[trees.get(q, [])[:1600]]; cells.append([len(b), len(t), int(b[:, 5].max() + 1) if len(b) else 1]); raw += pack(b, o) if len(b) else b""; traw += np.column_stack([(t[:, :2] - o) * 10, t[:, 2] * 10, rng.integers(0, 65535, len(t))]).round().clip(0, 65535).astype("<u2").tobytes() if len(t) else b""
            f.write(raw + traw); pa = f.tell(); f.write(pic); blocks.append([bx, by, at0, pa - at0, len(pic), cells])
    metro = []
    for col, b, ug, wk in duckdb.sql(f"SELECT color, building, underground, wkb FROM '{RAW}/metro_lines.parquet'").fetchall():
        q = shapely.get_coordinates(shapely.from_wkb(bytes(wk)))
        if not b and not ug: metro += [{"c": col, "line": ints(k.simplify(3).coords)} for k in shapely.get_parts(LineString(local(q[:, 0], q[:, 1])).intersection(disc)) if k.length > 40]
    ver = hashlib.sha256(); [ver.update((OUT / f"history-{f}").read_bytes()) for f in ("far.bin", "near.bin", "land.webp", "city.webp", "since.png")]
    at = lambda n, la, lo, y, t="": [n, *(round(float(v)) for v in local([lo], [la])[0]), t, y]
    NAMES = [at("Old city", 12.9665, 77.5775, 1900, "The Pete, where it all began"), at("Electronic City", 12.8480, 77.6650, 1985, "Begun in 1978"), at("Whitefield", 12.9698, 77.7500, 2000, "A village until the tech parks came"), at("Outer Ring Road", 12.9352, 77.6950, 2002, "Finished in 2002"), at("Jayanagar", 12.9250, 77.5838, 1900, "Fields in 1955"), at("Indiranagar", 12.9784, 77.6408, 1900), at("Yelahanka", 13.1005, 77.5963, 1900), at("NICE Road", 12.8800, 77.5000, 2007), at("Bellandur lake", 12.9370, 77.6650, 1900), at("Peenya", 13.0285, 77.5190, 1900, "Factories since the 1970s")]
    (OUT / "history-growth.json").write_text(json.dumps({"v": ver.hexdigest()[:8], "c": [round(float(v), 1) for v in C], "r": R, "buildings": len(y), "share": {k: round(float((y <= k).mean()), 3) for k in (1985, 2000, 2015)}, "tones": TONES, "far": sectors, "blocks": blocks, "metro": metro, "names": NAMES}, separators=(",", ":"))); (OUT / "history-growth.bin").unlink(missing_ok=True)
    print(*[f"{q.stat().st_size / 1e6:.2f} MB {q.name}" for q in sorted(OUT.glob("history-*")) if not q.name[8].isdigit()], sep="\n")
