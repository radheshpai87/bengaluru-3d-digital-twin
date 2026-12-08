import type { Frame, P } from "./geometry";
import { archive } from "./range";

const Z = 15, MERC = 20037508.342789244;
export interface Sewer { /** Diameter in millimetres. */ d: number; line: P[] }
/** BWSSB sewer lines around a site, from scripts/pipeline/11_pipes.py. Only called when the server has the file. */
export async function loadSewers(f: Frame, radius: number): Promise<Sewer[]> {
  const t = archive("/tiles/pipes.pmtiles"), size = (2 * MERC) / 2 ** Z, m = (radius + 150) / f.k, x0 = Math.floor((f.mx - m + MERC) / size), x1 = Math.floor((f.mx + m + MERC) / size), y0 = Math.floor((MERC - f.my - m) / size), y1 = Math.floor((MERC - f.my + m) / size), out: Sewer[] = [];
  await Promise.all(Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, async (_, i) => {
    const x = x0 + (i % (x1 - x0 + 1)), y = y0 + Math.floor(i / (x1 - x0 + 1)), d = await t.getZxy(Z, x, y); if (!d) return;
    for (const [mm, ...q] of JSON.parse(new TextDecoder().decode(d.data)) as number[][]) { const line: P[] = []; for (let k = 0; k + 1 < q.length; k += 2) line.push(f.fromMercator(-MERC + (x + q[k] / 4096) * size, MERC - (y + q[k + 1] / 4096) * size)); if (line.some((p) => Math.hypot(...p) < radius)) out.push({ d: mm, line }); }
  }));
  return out;
}
