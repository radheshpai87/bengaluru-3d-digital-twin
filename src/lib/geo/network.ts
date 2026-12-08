import type { Frame, P } from "./geometry";
import { archive } from "./range";
import type { Network, Street } from "./traffic";

const Z = 15, U = 4096, MERC = 20037508.342789244, SIZE = (2 * MERC) / 2 ** Z;
/** Points at most 15 m apart, so a street follows the ground. */
const fine = (p: P[]): P[] => p.flatMap((a, i) => { const b = p[i + 1]; if (!b) return [a]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 15)); return Array.from({ length: n }, (_, k): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
interface Tile { e: number[][]; s: number[] }

/** Streets inside the circle, cut at its rim. `height` gives metres above ground for a point on a flyover. */
export function decode(tiles: { x: number; y: number; t: Tile }[], f: Frame, radius: number, height: (p: P, level: number, along: P) => number): Network {
  const streets: Street[] = [], signals: P[] = [], at = (gx: number, gy: number): P => f.fromMercator(-MERC + (gx / U) * SIZE, MERC - (gy / U) * SIZE), inR = (p: P) => Math.hypot(...p) <= radius; let rims = 0;
  for (const { x, y, t } of tiles) {
    for (let i = 0; i < t.s.length; i += 2) { const p = at(x * U + t.s[i], y * U + t.s[i + 1]); if (inR(p)) signals.push(p); }
    for (const [c, one, level, ...q] of t.e) {
      const g: [number, number][] = []; for (let i = 0; i < q.length; i += 2) g.push([x * U + q[i], y * U + q[i + 1]]); const p = g.map((a) => at(...a)); if (!p.some(inR)) continue;
      let run: P[] = [], start = ""; const end = (key: string) => { if (run.length > 1) { const line = fine(run); streets.push({ c, one, line, y: line.map((a, i) => { const u = line[Math.max(0, i - 1)], v = line[Math.min(line.length - 1, i + 1)], L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return height(a, level, [(v[0] - u[0]) / L, (v[1] - u[1]) / L]); }), a: start, b: key }); } run = []; }, cross = (a: P, b: P): P => { let lo = 0, hi = 1; const ia = inR(a); for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (inR([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]) === ia) lo = m; else hi = m; } return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]; };
      p.forEach((a, i) => { if (inR(a)) { if (!run.length) { if (i) { run.push(cross(p[i - 1], a)); start = `rim${rims++}`; } else start = `${g[0]}`; } run.push(a); if (i === p.length - 1) end(`${g[i]}`); } else if (run.length) { run.push(cross(p[i - 1], a)); end(`rim${rims++}`); } });
    }
  }
  return { radius, streets, signals };
}
export async function loadNetwork(f: Frame, radius: number, height: (p: P, level: number, along: P) => number): Promise<Network> {
  const t = archive("/tiles/traffic.pmtiles"), m = (radius + 700) / f.k, x0 = Math.floor((f.mx - m + MERC) / SIZE), x1 = Math.floor((f.mx + m + MERC) / SIZE), y0 = Math.floor((MERC - f.my - m) / SIZE), y1 = Math.floor((MERC - f.my + m) / SIZE), out: { x: number; y: number; t: Tile }[] = [];
  await Promise.all(Array.from({ length: (x1 - x0 + 1) * (y1 - y0 + 1) }, async (_, i) => { const x = x0 + (i % (x1 - x0 + 1)), y = y0 + Math.floor(i / (x1 - x0 + 1)), d = await t.getZxy(Z, x, y); if (d) out.push({ x, y, t: JSON.parse(new TextDecoder().decode(d.data)) as Tile }); }));
  return decode(out, f, radius, height);
}
