"""The old sheets themselves, turned and bent into today's city, so they can lie on the ground under the models."""
from common import *
from scipy.interpolate import LinearNDInterpolator
import sheets

N = 2048
for year, crop in ((1791, None), (1843, None), (1924, [(8, 10), (882, 10), (882, 790), (8, 790)]), (1955, None)):
    S = getattr(sheets, f"S{year}"); d = json.loads((OUT / f"history-{year}.json").read_text()); (cx, cy), R = d["c"], d["r"]; w, h = S.im.width / S.k, S.im.height / S.k; gx, gy = np.meshgrid(np.linspace(0, w, 70), np.linspace(0, h, 70)); src = np.column_stack([gx.ravel(), gy.ravel()]); back = LinearNDInterpolator(S(src), src)
    m = 256; X, Y = np.meshgrid(np.linspace(cx - R, cx + R, m), np.linspace(cy + R, cy - R, m)); q = back(X, Y); ok = ~np.isnan(q[..., 0]); q = np.where(ok[..., None], q, -50); z = [nd.zoom(v, N / m, order=1) for v in (q[..., 0], q[..., 1])]; a = np.asarray(S.im).astype(float)
    if year == 1955: a = np.clip((a - 150) * 2.4, 0, 255)
    img = np.stack([nd.map_coordinates(a[..., c], [z[1] * S.k, z[0] * S.k], order=1, cval=-1) for c in range(3)], -1); inside = (img.min(-1) >= 0) & (z[0] > 2) & (z[1] > 2)
    if crop: x0, y0 = crop[0]; x1, y1 = crop[2]; inside &= (z[0] > x0) & (z[0] < x1) & (z[1] > y0) & (z[1] < y1)
    if year == 1791: inside &= (z[0] > 45) & (z[0] < 1455) & (z[1] > 45) & (z[1] < 1945)
    if year == 1843: inside &= (z[0] > 22) & (z[0] < 1470) & (z[1] > 32) & (z[1] < 1350) & ~((z[0] < 328) & (z[1] < 618))
    yy, xx = np.mgrid[0:N, 0:N]; inside &= np.hypot(xx - N / 2, yy - N / 2) < N / 2 - 2; out = np.dstack([np.clip(img, 0, 255), inside * 255]).astype("uint8"); Image.fromarray(out, "RGBA").save(OUT / f"history-{year}.webp", quality=82, method=6); print(year, f"{(OUT / f'history-{year}.webp').stat().st_size / 1e6:.2f} MB")
