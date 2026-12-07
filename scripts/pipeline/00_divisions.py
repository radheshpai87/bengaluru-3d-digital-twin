"""District boundaries from Overture, used to clip everything else."""
import json
import duckdb
from config import RAW, OVERTURE_RELEASE as R, WEST, SOUTH, EAST, NORTH, DISTRICTS

if not (RAW / "divisions.geojson").exists():
    c = duckdb.connect(); c.execute("INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'")
    rows = c.execute(f"""SELECT names.primary, ST_AsGeoJSON(geometry) FROM read_parquet('s3://overturemaps-us-west-2/release/{R}/theme=divisions/type=division_area/*')
      WHERE country='IN' AND subtype='county' AND bbox.xmin<{EAST} AND bbox.xmax>{WEST} AND bbox.ymin<{NORTH} AND bbox.ymax>{SOUTH}""").fetchall()
    (RAW / "divisions.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": [{"type": "Feature", "properties": {"name": n}, "geometry": json.loads(g)} for n, g in rows]}))
    assert set(DISTRICTS) <= {n for n, _ in rows}, "a district was renamed: update config.py"
print("divisions ready")
