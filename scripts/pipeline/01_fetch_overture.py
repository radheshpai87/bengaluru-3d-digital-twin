"""Download Overture Maps layers for Bengaluru to local parquet (ODbL / CDLA)."""
import sys, time
import duckdb
from config import RAW, WEST, SOUTH, EAST, NORTH, OVERTURE_RELEASE as REL

LAYERS = {
    "buildings": ("buildings", "building",
        "id, names.primary AS name, subtype, class, height, num_floors, min_height, has_parts, "
        "roof_shape, is_underground, sources[1].dataset AS source"),
    "building_parts": ("buildings", "building_part",
        "id, building_id, height, num_floors, min_height, roof_shape"),
    "segments": ("transportation", "segment",
        "id, names.primary AS name, subtype, class, subclass, road_flags, rail_flags, level_rules, width_rules, road_surface"),
    "network": ("transportation", "segment", "id, subtype, class, connectors, access_restrictions, level_rules"),
    "water": ("base", "water", "id, names.primary AS name, subtype, class, is_intermittent"),
    "land_use": ("base", "land_use", "id, names.primary AS name, subtype, class"),
    "land": ("base", "land", "id, names.primary AS name, subtype, class"),
    "infrastructure": ("base", "infrastructure", "id, names.primary AS name, subtype, class"),
    "places": ("places", "place",
        "id, names.primary AS name, basic_category AS category, confidence, operating_status"),
}

con = duckdb.connect()
con.execute("INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; SET preserve_insertion_order=false")
wanted = sys.argv[1:] or list(LAYERS)
for key in wanted:
    theme, typ, cols = LAYERS[key]
    out = RAW / f"{key}.parquet"
    if out.exists():
        print(key, "exists"); continue
    t = time.time()
    con.execute(f"""COPY (
      SELECT {cols}, ST_AsWKB(geometry) AS wkb
      FROM read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme={theme}/type={typ}/*', hive_partitioning=1)
      WHERE bbox.xmin < {EAST} AND bbox.xmax > {WEST} AND bbox.ymin < {NORTH} AND bbox.ymax > {SOUTH}
    ) TO '{out}.tmp' (FORMAT PARQUET, COMPRESSION ZSTD)""")
    (RAW / f"{key}.parquet.tmp").rename(out)
    n = con.execute(f"SELECT count(*) FROM '{out}'").fetchall()[0][0]
    print(f"{key}: {n:,} rows, {out.stat().st_size/1e6:.1f} MB, {time.time()-t:.0f}s", flush=True)
