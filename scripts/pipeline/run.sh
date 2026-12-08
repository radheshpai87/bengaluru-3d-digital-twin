#!/bin/sh
# Build every map file from open data. Needs about 5 GB of disk, 16 GB of memory and an hour or two.
# Downloads already in data/raw are reused. Delete that folder to start from fresh data.
set -eu
cd "$(dirname "$0")"
[ -d ../../.venv-data ] || { python3 -m venv ../../.venv-data && ../../.venv-data/bin/pip install -q -r requirements.txt; }
PY=../../.venv-data/bin/python
for s in 00_divisions 01_fetch_overture 02_fetch_rasters 03_fetch_civic 04_buildings 05_elevated 06_water_risk 07_trees_openland 08_tiles 09_ground 10_analysis; do echo "== $s"; $PY -u "$s.py"; done
ls -lh ../../public/tiles
