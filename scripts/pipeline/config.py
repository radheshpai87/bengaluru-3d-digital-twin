"""Shared settings for the Bengaluru data pipeline."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"          # downloads, git-ignored
OUT = ROOT / "public" / "tiles"      # built artefacts served to the browser
RAW.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

# Covers all 243 BBMP wards plus Electronic City, with a small margin.
WEST, SOUTH, EAST, NORTH = 77.45, 12.80, 77.80, 13.15
OVERTURE_RELEASE = "2026-11-18.0"
UTM = "EPSG:32643"  # metres, correct zone for Bengaluru
