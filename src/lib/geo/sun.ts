const rad = Math.PI / 180;
export interface SunPos { altitude: number; azimuth: number } // radians; azimuth clockwise from north

/** Low-precision solar position (Astronomical Almanac), good to about 0.01 degree. `t` is a UTC instant. */
export function sunPosition(t: Date, lat: number, lon: number): SunPos {
  const n = t.getTime() / 86400000 + 2440587.5 - 2451545;
  const L = (280.46 + 0.9856474 * n) * rad, g = (357.528 + 0.9856003 * n) * rad;
  const lam = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 4e-7 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const H = ((280.46061837 + 360.98564736629 * n + lon) % 360) * rad - ra, p = lat * rad;
  return {
    altitude: Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)),
    azimuth: (Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H)) + 2 * Math.PI) % (2 * Math.PI),
  };
}
/** Minutes after midnight IST on a given day, as an instant. India has no daylight saving. */
export const istInstant = (day: string, minutes: number) => new Date(Date.parse(`${day}T00:00:00Z`) + (minutes - 330) * 60000);
/** Unit vector toward the sun: x east, y up, z south (three.js axes). */
export const sunVector = ({ altitude: a, azimuth: z }: SunPos): [number, number, number] => [Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a)];
export function daylight(day: string, lat: number, lon: number) {
  let rise = -1, set = -1;
  for (let m = 0; m < 1440; m++) { const up = sunPosition(istInstant(day, m), lat, lon).altitude > -0.0145; if (up && rise < 0) rise = m; if (up) set = m; }
  return { rise, set };
}
