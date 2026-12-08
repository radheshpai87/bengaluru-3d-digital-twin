import type { Frame, P } from "./geometry";
import { archive } from "./range";

const Z = 13, MERC = 20037508.342789244;
/** Vegetation and ground heat at a point, from scripts/pipeline/10_analysis.py. NaN means no data. */
export interface Measured { ndvi: (p: P) => number; heat: (p: P) => number; /** Square metres of home per resident across the region. */ floorPerPerson: number }

export async function loadMeasured(f: Frame, radius: number): Promise<Measured> {
  const t = archive("/tiles/analysis.pmtiles"), size = (2 * MERC) / 2 ** Z, m = (radius + 40) / f.k;
  const x0 = Math.floor((f.mx - m + MERC) / size), x1 = Math.floor((f.mx + m + MERC) / size), y0 = Math.floor((MERC - f.my - m) / size), y1 = Math.floor((MERC - f.my + m) / size), W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256;
  const b = [0, 1].map(() => new Uint8Array(W * H));
  await Promise.all(Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, async (_, i) => {
    const x = x0 + (i % (x1 - x0 + 1)), y = y0 + Math.floor(i / (x1 - x0 + 1)), d = await t.getZxy(Z, x, y); if (!d) return; const a = new Uint8Array(d.data);
    for (let k = 0; k < 2; k++) for (let r = 0; r < 256; r++) b[k].set(a.subarray(k * 65536 + r * 256, k * 65536 + r * 256 + 256), ((y - y0) * 256 + r) * W + (x - x0) * 256);
  }));
  const pos = ([px, py]: P) => [((px / f.k + f.mx + MERC) / size - x0) * 256, ((MERC - (py / f.k + f.my)) / size - y0) * 256];
  const raw = (a: Uint8Array, c: number, r: number) => a[Math.max(0, Math.min(H - 1, r)) * W + Math.max(0, Math.min(W - 1, c))];
  const smooth = (a: Uint8Array) => (p: P) => { const [X, Y] = pos(p), c = Math.floor(X - 0.5), r = Math.floor(Y - 0.5), u = X - 0.5 - c, v = Y - 0.5 - r; let s = 0, w = 0; for (const [dc, dr, k] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const q = raw(a, c + dc, r + dr); if (q) { s += (q - 1) * k; w += k; } } return w > 0.01 ? s / w : NaN; };
  const nd = smooth(b[0]), ht = smooth(b[1]);
  return { ndvi: (p) => (nd(p) / 254) * 1.2 - 0.2, heat: (p) => ht(p) / 5 + 15, floorPerPerson: Number(((await t.getMetadata()) as { floor_per_person?: number }).floor_per_person) };
}
