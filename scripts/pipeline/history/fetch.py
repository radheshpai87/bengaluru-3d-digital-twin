"""Gets the old maps (Wikimedia Commons, public domain) and the record of built-up land (DLR, CC BY 4.0). Files already there are kept."""
import time, urllib.parse, urllib.request
from common import RAW, json

TO = RAW / "history"; TO.mkdir(exist_ok=True); AGENT = {"User-Agent": "bengaluru-map-pipeline/1.0"}
MAPS = {1791: "Plan of Bangalore (with the Attacks) taken by the English Army under the Command of the Rt. Honble. Earl Cornwallis - March 22nd 1791.jpg", 1843: "Plan of Bangalore Cantonment 1843.jpg", 1924: "Bangalore1924 map.png", 1955: "Map India and Pakistan 1-250,000 Tile ND 44-13 Bangalore and Vicinity (verso).jpg"}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=300).read()
for year, name in MAPS.items():
    f = TO / f"{year}.img"
    if f.exists(): continue
    q = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(dict(action="query", titles=f"File:{name}", prop="imageinfo", iiprop="url", format="json")))); time.sleep(5); f.write_bytes(get(next(iter(q["query"]["pages"].values()))["imageinfo"][0]["url"])); print(year, f"{f.stat().st_size / 1e6:.1f} MB"); time.sleep(5)  # they ask for pauses
w = "WSFevolution_v1_76_12"; f = TO / f"{w}.tif"
if not f.exists(): f.write_bytes(get(f"https://download.geoservice.dlr.de/WSF_EVO/files/{w}/{w}.tif")); print(w, f"{f.stat().st_size / 1e6:.1f} MB")
