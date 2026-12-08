"""Optional: BWSSB sewer lines for the underground plate.

OpenCity publishes them as public-domain KML, but its site only lets people in a browser download, so this step cannot
fetch them. Download the three "Detailed Map" KML files yourself and put them in data/manual:
  https://data.opencity.in/dataset/bwssb-sewerage-line-maps-for-bengaluru

Writes data/tiles/pipes.pmtiles: one gzipped JSON list per zoom-15 tile, [[diameter_mm, x0, y0, x1, y1, ...], ...] in 1/4096 of a tile.
"""
import collections, gzip, json, re, sys
import xml.etree.ElementTree as ET
from math import asinh, cos, hypot, pi, radians, tan
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from config import ROOT, OUT, WEST, SOUTH, EAST, NORTH

SRC = ROOT / "data" / "manual"; Z, n = 15, 2**15
files = [f for f in (sorted(SRC.glob("*.kml")) if SRC.exists() else []) if re.search("sewer", f.name, re.I)]
if not files: print("No sewer files in data/manual, so the underground plate will show drains and metro tunnels only."); sys.exit()

def band(name):
    """Typical size for the file's diameter range, used when a line carries no diameter of its own."""
    s = re.sub(r"[^a-z0-9]+", " ", name.lower())
    if re.search(r"between|150 (and|to) 300", s): return 225
    if re.search(r"up ?to 150|less than or equal to 150|150 ?mm$", s): return 150
    if re.search(r"300 ?mm and above|above 300|greater than 300|300 ?mm", s): return 450
    raise SystemExit(f"Cannot tell the pipe size from the file name: {name}. Keep the name it was downloaded with.")

tag = lambda e: e.tag.rsplit("}", 1)[-1]
def diameter(pm, typical):
    for e in pm.iter():
        k = e.get("name", "") if tag(e) in ("SimpleData", "Data") else ""
        if re.search("dia", k, re.I):
            m = re.search(r"\d+(\.\d+)?", "".join(e.itertext()))
            if m and 50 <= float(m[0]) <= 4000: return round(float(m[0]))
    return typical

tiles, km, seen, odd = collections.defaultdict(list), collections.Counter(), set(), 0
for f in files:
    typical = band(f.stem); got = 0
    for _, pm in ET.iterparse(f, events=("end",)):
        if tag(pm) != "Placemark": continue
        d = diameter(pm, typical)
        for c in pm.iter():
            if tag(c) != "coordinates" or not c.text: continue
            p = [tuple(map(float, q.split(",")[:2])) for q in c.text.split()]
            p = [q for i, q in enumerate(p) if not i or q != p[i-1]]
            if len(p) < 2: continue
            if not all(WEST <= x <= EAST and SOUTH <= y <= NORTH for x, y in p): odd += 1; continue
            k = (d, min(p[0], p[-1]), max(p[0], p[-1]), len(p))
            if k in seen: continue
            seen.add(k); got += 1
            xy = [((x+180)/360*n, (1-asinh(tan(radians(y)))/pi)/2*n) for x, y in p]
            for i in range(0, len(xy)-1, 12):  # short runs, each kept whole in the tile that holds its middle
                q = xy[i:i+13]; m = q[len(q)//2]; tx, ty = int(m[0]), int(m[1]); tiles[tx, ty].append([d] + [round(v) for a, b in q for v in ((a-tx)*4096, (b-ty)*4096)])
            km["up to 150" if d <= 150 else "150 to 300" if d < 300 else "300 and above"] += sum(hypot((a[0]-b[0])*111320*cos(radians(13)), (a[1]-b[1])*110650) for a, b in zip(p, p[1:]))/1000
        pm.clear()
    print(f.name, got, "lines", flush=True)
if not tiles: raise SystemExit("The sewer files hold no lines inside Bengaluru.")
e7 = lambda v: int(v*1e7); part = OUT / "pipes.pmtiles.part"
with open(part, "wb") as f:
    w = Writer(f)
    for tid, x, y in sorted((zxy_to_tileid(Z, x, y), x, y) for x, y in tiles): w.write_tile(tid, gzip.compress(json.dumps(tiles[x, y], separators=(",", ":")).encode(), 9, mtime=0))
    w.finalize({"tile_type": TileType.UNKNOWN, "tile_compression": Compression.GZIP, "min_lon_e7": e7(WEST), "min_lat_e7": e7(SOUTH), "max_lon_e7": e7(EAST), "max_lat_e7": e7(NORTH), "center_zoom": Z, "center_lon_e7": e7(77.5946), "center_lat_e7": e7(12.9716)}, {"name": "BWSSB sewer lines, via OpenCity", "km": {k: round(v) for k, v in km.items()}})
part.replace(OUT / "pipes.pmtiles"); print({k: f"{v:.0f} km" for k, v in km.items()}, "outside the region:", odd, f"{(OUT / 'pipes.pmtiles').stat().st_size/1e6:.1f} MB")
