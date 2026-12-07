"""Download civic layers: drains, lakes, lost lakes, wards, bus stops, metro, trees.

MOD Foundation "Building a Resilient Bengaluru" layers carry no stated licence:
attribute them, and confirm permission before any commercial release.
BMTC stops: Vonter/bmtc-gtfs (ODbL). Metro and trees: OpenStreetMap (ODbL).
"""
import io, json, time, urllib.parse, urllib.request, zipfile, csv
from config import RAW, WEST, SOUTH, EAST, NORTH

UA = {"User-Agent": "naksha-data-pipeline/1.0"}
def get(u, data=None, t=300):
    return urllib.request.urlopen(urllib.request.Request(u, data=data, headers=UA), timeout=t).read()

MOD = "https://raw.githubusercontent.com/soniadas123/bengaluru-water-map/HEAD/data/"
for name, f in {
    "gba_wards": "mod-foundation_gba_wards (1).geojson", "gba_corporations": "mod-foundation_gba_corporations (2).geojson",
    "gba_boundary": "mod-foundation_gba_boundary (1).geojson", "lakes": "mod-foundation_lakes_existing (1).geojson",
    "lakes_lost": "mod-foundation_lakes_lost (1).geojson", "drains_primary": "mod-foundation_primarydrains.geojson",
    "drains_secondary": "mod-foundation_secondarydrains.geojson"}.items():
    p = RAW / f"{name}.geojson"
    if not p.exists(): p.write_bytes(get(MOD + urllib.parse.quote(f)))
    fs = json.loads(p.read_text())["features"]; print(name, len(fs), list(fs[0]["properties"].items())[:9])

p = RAW / "bus_stops.json"
if not p.exists():
    z = zipfile.ZipFile(io.BytesIO(get("https://raw.githubusercontent.com/Vonter/bmtc-gtfs/HEAD/gtfs/bmtc.zip")))
    rows = csv.DictReader(io.TextIOWrapper(z.open("stops.txt"), "utf-8-sig"))
    p.write_text(json.dumps([{"name": r["stop_name"], "lat": float(r["stop_lat"]), "lon": float(r["stop_lon"])} for r in rows]))
print("bus stops", len(json.loads(p.read_text())))

B = f"({SOUTH},{WEST},{NORTH},{EAST})"
Q = {
 "osm_metro": f'[out:json][timeout:180];(way[railway~"^(subway|light_rail)$"]{B};way[railway=construction][construction~"subway|light_rail"]{B};way[railway=proposed][proposed~"subway|light_rail"]{B};node[railway=station]{B};node[station=subway]{B};way[station=subway]{B};relation[route=subway]{B};);out geom;',
 "osm_bridges": f'[out:json][timeout:180];way[highway][bridge]{B};out geom;',
 "osm_trees": f'[out:json][timeout:180];node[natural=tree]{B};out;',
}
for name, q in Q.items():
    p = RAW / f"{name}.json"
    for i in range(6):
        if p.exists(): break
        try:
            d = get("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": q}).encode()); json.loads(d); p.write_bytes(d)
        except Exception as e: print(name, "retry", e); time.sleep(20 * (i + 1))
    if p.exists(): print(name, len(json.loads(p.read_text())["elements"]))
    time.sleep(5)
