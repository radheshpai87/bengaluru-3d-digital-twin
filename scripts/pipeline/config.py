"""Shared settings for the Bengaluru data pipeline."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"          # downloads, git-ignored
OUT = ROOT / "data" / "tiles"        # built artefacts, served to signed-in people by src/app/tiles
RAW.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

# Bengaluru Urban and Bengaluru North (formerly Bangalore Rural) districts.
WEST, SOUTH, EAST, NORTH = 77.18, 12.65, 77.97, 13.50
DISTRICTS = ("Bengaluru Urban", "Bengaluru North")
# Greater Bengaluru Authority area: the only part with mapped official drains and wards.
CORE = (77.45, 12.80, 77.80, 13.15)
OVERTURE_RELEASE = "2026-11-18.0"
UTM = "EPSG:32643"  # metres, correct zone for Bengaluru
