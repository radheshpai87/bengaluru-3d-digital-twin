/**
 * How busy Bengaluru's roads are at each hour, starting at midnight.
 * Speed: TomTom Traffic Index, city centre, all of 2025. The five weekdays are averaged here.
 * Vehicles: share of a day's traffic passing in each hour, read off the chart of 24-hour counts on nine Bengaluru roads
 * (JICA master plan for traffic systems, figure 2.14, middle of the nine). They were counted on a weekday, and weekends use the same shape.
 */
const SPEED = [
  [28, 29.7, 31.2, 30.9, 28.8, 25.7, 23.1, 19.7, 17.4, 15.2, 14.6, 14.6, 14.8, 15.3, 15.2, 14.8, 14.6, 13.8, 13.3, 14.6, 16.7, 18.6, 21.3, 25.1],
  [27.3, 29.4, 30.6, 30.6, 28.1, 24.9, 22.8, 20.5, 18.8, 17, 15.9, 14.9, 14.1, 13.9, 14.1, 13.9, 13.7, 13.5, 13.3, 14.2, 15.8, 17.2, 19.6, 23.3],
  [26.6, 28.6, 29.9, 30.6, 28.8, 26.1, 24.1, 21.9, 20.8, 19.6, 18.5, 17.3, 16.6, 16.7, 16.5, 16.3, 16.5, 16.6, 16.3, 16.8, 18.1, 19.4, 21.9, 25.5],
];
const PASSING = [1.1, 0.9, 0.8, 0.9, 1.4, 1.9, 2.6, 3.6, 5.2, 6.9, 7.1, 6.6, 5.7, 5.2, 5.3, 5.6, 5.9, 6.4, 6.5, 6.5, 5.7, 4.2, 2.6, 1.7];
export const TOMTOM = "https://www.tomtom.com/traffic-index/city/bengaluru/", COUNTS = "https://openjicareport.jica.go.jp/pdf/12235198_01.pdf";

export interface Hour { /** Average speed across the city. */ kmh: number; /** Vehicles on the road at once, against a weekday at 6:30 pm. */ share: number }
/** Each figure covers a whole hour, so it belongs to the half hour. Slide between them. */
const between = (a: number[], minutes: number) => { const h = (((minutes / 60 - 0.5) % 24) + 24) % 24, i = Math.floor(h), t = h - i; return a[i] * (1 - t) + a[(i + 1) % 24] * t; };
const PEAK = PASSING[18] / SPEED[0][18];
/** `day` is a date like 2026-12-08. Vehicles on the road at once are those passing in an hour divided by how fast they go. */
export function roadsAt(day: string, minutes: number): Hour { const d = new Date(`${day}T00:00:00Z`).getUTCDay(), kmh = between(SPEED[d === 0 ? 2 : d === 6 ? 1 : 0], minutes); return { kmh, share: Math.min(1, between(PASSING, minutes) / kmh / PEAK) }; }
export const busy = (share: number) => (share > 0.85 ? "Rush hour" : share > 0.5 ? "Busy" : share > 0.1 ? "Light traffic" : "Nearly empty roads");
export const clock = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${m >= 720 ? "pm" : "am"}`;
