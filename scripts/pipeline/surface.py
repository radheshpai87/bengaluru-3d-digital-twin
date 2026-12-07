"""The bare ground. Copernicus is a surface model, so knock buildings and trees down, then smooth."""
import rasterio
from scipy import ndimage as nd
from config import RAW


def ground():
    with rasterio.open(RAW / "dem_30m.tif") as ds: z, T = ds.read(1), ds.transform
    bad = z < 400
    if bad.any(): z = z[tuple(nd.distance_transform_edt(bad, return_distances=False, return_indices=True))]
    return nd.gaussian_filter(nd.grey_opening(z, size=(5, 5)), 1.3), T
