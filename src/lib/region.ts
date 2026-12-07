/** Bengaluru Urban and Bengaluru North (formerly Bangalore Rural). Matches scripts/pipeline/config.py. */
export const BOUNDS = { west: 77.18, south: 12.65, east: 77.97, north: 13.5 } as const;
export const CENTER = { lon: 77.5946, lat: 12.9716 } as const;
export const inRegion = (lon: number, lat: number) => lon > BOUNDS.west && lon < BOUNDS.east && lat > BOUNDS.south && lat < BOUNDS.north;
export const MAX_SITE_RADIUS = 700;
export const MIN_SITE_RADIUS = 100;
