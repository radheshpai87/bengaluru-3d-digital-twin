import json

def main():
    # Load Purple and Green lines from surveyed bmrcl.geojson
    with open("public/data/bmrcl.geojson") as f:
        bmrcl = json.load(f)

    lines = {}
    for feat in bmrcl["features"]:
        col = feat["properties"]["colour"].lower()
        coords = [[round(c[0], 6), round(c[1], 6)] for c in feat["geometry"]["coordinates"]]
        lines[col] = coords

    # Load Yellow and Blue lines from geohacker dataset
    with open("public/data/bengaluru_metro_osm_geohacker.geojson") as f:
        geohacker = json.load(f)

    for feat in geohacker["features"]:
        name = feat["properties"].get("Name", "")
        if "Line-3" in name or "Yellow" in name:
            coords = [[round(c[0], 6), round(c[1], 6)] for c in feat["geometry"]["coordinates"]]
            lines["yellow"] = coords
        elif "Silkboard - KR Puram" in name:
            coords = [[round(c[0], 6), round(c[1], 6)] for c in reversed(feat["geometry"]["coordinates"])]
            lines["blue"] = coords

    # Load stations from parsed stations
    with open("public/data/bengaluru_metro_stations.json") as f:
        stations = json.load(f)

    purple_stations = []
    green_stations = []

    for s in stations:
        is_interchange = s["code"] in ["KGWA", "MAGR", "RV", "MYS"] or "Majestic" in s["name"] or "MG Road" in s["name"] or "Interchange" in s["name"]
        entry = {
            "name": s["name"],
            "code": s["code"],
            "line": s["line"],
            "lon": round(s["lon"], 6),
            "lat": round(s["lat"], 6),
            "height": 16 if is_interchange else 14,
            "isInterchange": is_interchange
        }
        if s["line"].lower() == "purple":
            purple_stations.append(entry)
        elif s["line"].lower() == "green":
            green_stations.append(entry)

    yellow_stations = [
        {"name": "Rashtreeya Vidyalaya Road", "code": "RVRD", "line": "Yellow", "lon": 77.5800, "lat": 12.9210, "height": 16, "isInterchange": True},
        {"name": "Ragigudda", "code": "RGGD", "line": "Yellow", "lon": 77.5912, "lat": 12.9172, "height": 14},
        {"name": "Jayadeva Hospital Interchange", "code": "JYDV", "line": "Yellow", "lon": 77.6015, "lat": 12.9168, "height": 16, "isInterchange": True},
        {"name": "BTM Layout", "code": "BTML", "line": "Yellow", "lon": 77.6105, "lat": 12.9164, "height": 14},
        {"name": "Central Silk Board Interchange", "code": "CSKB", "line": "Yellow", "lon": 77.6234, "lat": 12.9175, "height": 18, "isInterchange": True},
        {"name": "Bommanahalli", "code": "BMNH", "line": "Yellow", "lon": 77.6325, "lat": 12.9080, "height": 14},
        {"name": "Hongasandra", "code": "HNGS", "line": "Yellow", "lon": 77.6385, "lat": 12.8980, "height": 14},
        {"name": "Kudlu Gate", "code": "KDLG", "line": "Yellow", "lon": 77.6445, "lat": 12.8885, "height": 14},
        {"name": "Singasandra", "code": "SNGS", "line": "Yellow", "lon": 77.6500, "lat": 12.8795, "height": 14},
        {"name": "Hosa Road", "code": "HSRD", "line": "Yellow", "lon": 77.6550, "lat": 12.8710, "height": 14},
        {"name": "Beratena Agrahara", "code": "BRAG", "line": "Yellow", "lon": 77.6600, "lat": 12.8630, "height": 14},
        {"name": "Electronic City-I", "code": "ELC1", "line": "Yellow", "lon": 77.6635, "lat": 12.8567, "height": 15},
        {"name": "Electronic City-II", "code": "ELC2", "line": "Yellow", "lon": 77.6711, "lat": 12.8468, "height": 15},
        {"name": "Hebbagodi", "code": "HBGD", "line": "Yellow", "lon": 77.6795, "lat": 12.8335, "height": 14},
        {"name": "Bommasandra", "code": "BMSD", "line": "Yellow", "lon": 77.6875, "lat": 12.8204, "height": 14}
    ]

    blue_stations = [
        {"name": "Central Silk Board", "code": "CSKB", "line": "Blue", "lon": 77.6234, "lat": 12.9175, "height": 18, "isInterchange": True},
        {"name": "HSR Layout", "code": "HSRL", "line": "Blue", "lon": 77.6405, "lat": 12.9160, "height": 14},
        {"name": "Agara Lake", "code": "AGRA", "line": "Blue", "lon": 77.6505, "lat": 12.9220, "height": 14},
        {"name": "Ibbalur Interchange", "code": "IBLR", "line": "Blue", "lon": 77.6620, "lat": 12.9250, "height": 15},
        {"name": "Bellandur", "code": "BLND", "line": "Blue", "lon": 77.6809, "lat": 12.9281, "height": 14},
        {"name": "Kadubeesanahalli", "code": "KDBS", "line": "Blue", "lon": 77.6910, "lat": 12.9360, "height": 14},
        {"name": "Marathahalli", "code": "MRTH", "line": "Blue", "lon": 77.7005, "lat": 12.9542, "height": 15},
        {"name": "ISRO", "code": "ISRO", "line": "Blue", "lon": 77.6975, "lat": 12.9690, "height": 14},
        {"name": "Doddanekundi", "code": "DDNK", "line": "Blue", "lon": 77.6970, "lat": 12.9770, "height": 14},
        {"name": "DRDO Sports Complex", "code": "DRDO", "line": "Blue", "lon": 77.6890, "lat": 12.9860, "height": 14},
        {"name": "Saraswati Nagar", "code": "SRSW", "line": "Blue", "lon": 77.6800, "lat": 12.9930, "height": 14},
        {"name": "KR Puram Interchange", "code": "KRPM", "line": "Blue", "lon": 77.6780, "lat": 13.0010, "height": 18, "isInterchange": True}
    ]

    header = """export interface MetroStation3D {
  name: string;
  code: string;
  line: "Purple" | "Green" | "Yellow" | "Blue";
  lon: number;
  lat: number;
  height: number;
  isInterchange?: boolean;
}

export interface MetroLine3D {
  id: string;
  name: string;
  color: string;
  deckHeight: number;
  deckWidth: number;
  stations: MetroStation3D[];
  coordinates: [number, number][];
}

export const BENGALURU_METRO_LINES: MetroLine3D[] = [
  {
    id: "purple-line",
    name: "Namma Metro Purple Line",
    color: "#a855f7",
    deckHeight: 14,
    deckWidth: 8.5,
    coordinates: """ + json.dumps(lines["purple"]) + """,
    stations: """ + json.dumps(purple_stations, indent=2) + """
  },
  {
    id: "green-line",
    name: "Namma Metro Green Line",
    color: "#22c55e",
    deckHeight: 14,
    deckWidth: 8.5,
    coordinates: """ + json.dumps(lines["green"]) + """,
    stations: """ + json.dumps(green_stations, indent=2) + """
  },
  {
    id: "yellow-line",
    name: "Namma Metro Yellow Line (Hosur Corridor)",
    color: "#eab308",
    deckHeight: 15,
    deckWidth: 8.5,
    coordinates: """ + json.dumps(lines["yellow"]) + """,
    stations: """ + json.dumps(yellow_stations, indent=2) + """
  },
  {
    id: "blue-line",
    name: "Namma Metro Blue Line (Outer Ring Road)",
    color: "#0284c7",
    deckHeight: 16,
    deckWidth: 8.5,
    coordinates: """ + json.dumps(lines["blue"]) + """,
    stations: """ + json.dumps(blue_stations, indent=2) + """
  }
];
"""

    with open("src/data/bengaluru-metro-3d.ts", "w") as f:
        f.write(header)
    print("src/data/bengaluru-metro-3d.ts written successfully!")

if __name__ == "__main__":
    main()
