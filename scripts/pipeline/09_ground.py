"""Ground heights for the 3D scene as plain numbers: 256 x 256 int16 decimetres per zoom-12 tile.

The map's relief shading reads images, but heights must not go through a browser's image decoder:
it can fail, and privacy modes alter pixels that a page reads back.
"""
import gzip
import numpy as np
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from scipy import ndimage as nd
from surface import ground
from config import OUT, WEST, SOUTH, EAST, NORTH

Z, n = 12, 2**12; z, T = ground(); e7 = lambda v: int(v * 1e7)
tx = lambda lo: int((lo + 180) / 360 * n); ty = lambda la: int((1 - np.arcsinh(np.tan(np.radians(la))) / np.pi) / 2 * n)
ids = sorted((zxy_to_tileid(Z, x, y), x, y) for x in range(tx(WEST), tx(EAST) + 1) for y in range(ty(NORTH), ty(SOUTH) + 1)); part = OUT / "ground.pmtiles.part"
with open(part, "wb") as f:
    w = Writer(f); px = (np.arange(256) + .5) / 256
    for tid, x, y in ids:
        lo = (x + px) / n * 360 - 180; la = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y + px) / n))))
        e = nd.map_coordinates(z, np.meshgrid((la - T.f) / T.e - .5, (lo - T.c) / T.a - .5, indexing="ij"), order=1, mode="nearest")
        w.write_tile(tid, gzip.compress(np.round(e * 10).astype("<i2").tobytes(), 9, mtime=0))
    w.finalize({"tile_type": TileType.UNKNOWN, "tile_compression": Compression.GZIP, "min_lon_e7": e7(WEST), "min_lat_e7": e7(SOUTH), "max_lon_e7": e7(EAST), "max_lat_e7": e7(NORTH), "center_zoom": Z, "center_lon_e7": e7(77.5946), "center_lat_e7": e7(12.9716)}, {"name": "Bengaluru ground heights, int16 decimetres"})
part.replace(OUT / "ground.pmtiles"); print(len(ids), "tiles", (OUT / "ground.pmtiles").stat().st_size / 1e6, "MB", z.min(), z.max())
