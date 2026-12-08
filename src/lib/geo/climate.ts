export interface HourlyArchive { time: string[]; temperature_2m: (number | null)[]; precipitation: (number | null)[]; wind_speed_10m: (number | null)[]; wind_direction_10m: (number | null)[]; direct_radiation?: (number | null)[]; diffuse_radiation?: (number | null)[] }
export interface Month { tMin: number; tMax: number; tMean: number; rain: number }
export interface Climate { months: Month[]; rose: number[][]; calm: number; annualRain: number; /** kWh on a square metre of flat ground in a year. */ sun?: { direct: number; diffuse: number } }
export const SPEED_BANDS = [0.5, 1.5, 3, 5, 8] as const;

/** rose[direction 0-15 clockwise from N][speed band] = share of all hours. Direction is where wind comes FROM. */
export function summariseClimate(h: HourlyArchive): Climate {
  const rose = Array.from({ length: 16 }, () => SPEED_BANDS.map(() => 0));
  const years = new Set<string>(), rain = Array(12).fill(0), days = new Map<string, number[]>();
  let calm = 0, n = 0;
  h.time.forEach((t, i) => {
    years.add(t.slice(0, 4));
    rain[+t.slice(5, 7) - 1] += h.precipitation[i] ?? 0;
    const T = h.temperature_2m[i], s = h.wind_speed_10m[i], d = h.wind_direction_10m[i];
    if (T != null) { const k = t.slice(0, 10), a = days.get(k); if (a) a.push(T); else days.set(k, [T]); }
    if (s == null || d == null) return;
    n++;
    if (s < SPEED_BANDS[0]) { calm++; return; }
    rose[Math.round(d / 22.5) % 16][SPEED_BANDS.findLastIndex((b) => s >= b)]++;
  });
  const acc = Array.from({ length: 12 }, () => ({ lo: 0, hi: 0, mean: 0, n: 0 }));
  for (const [k, a] of days) { const m = acc[+k.slice(5, 7) - 1]; m.lo += Math.min(...a); m.hi += Math.max(...a); m.mean += a.reduce((x, y) => x + y, 0) / a.length; m.n++; }
  const r1 = (v: number) => Math.round(v * 10) / 10, Y = years.size || 1;
  const months = acc.map((m, i) => ({ tMin: r1(m.lo / m.n), tMax: r1(m.hi / m.n), tMean: r1(m.mean / m.n), rain: Math.round(rain[i] / Y) }));
  const year = (a?: (number | null)[]) => Math.round((a ?? []).reduce<number>((t, v) => t + (v ?? 0), 0) / 1000 / Y), sun = h.direct_radiation?.length ? { direct: year(h.direct_radiation), diffuse: year(h.diffuse_radiation) } : undefined;
  return { months, rose: rose.map((b) => b.map((c) => c / (n || 1))), calm: calm / (n || 1), annualRain: months.reduce((a, m) => a + m.rain, 0), sun };
}
