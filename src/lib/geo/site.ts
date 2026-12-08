import type { Frame, P, Ring } from "./geometry";

export type HeightSource = 0 | 1 | 2 | 3;
export const HEIGHT_SOURCE = ["Mapped height", "Mapped floor count × 3.3 m", "Satellite estimate (2023)", "No data: shown as one storey"] as const;
/** Bits of a building's `e` flag, set by scripts/pipeline/06_water_risk.py. */
export const FLAG = { lake: 1, drainBuffer: 2, lostLake: 4, overDrain: 8 } as const;

export interface Building { id: number; name?: string; h: number; hs: HeightSource; e: number; use: string; useMapped: boolean; rings: Ring[]; at: P }
export interface Road { name?: string; c: string; w: number; bridge: boolean; tunnel: boolean; line: P[] }
export interface Patch { k: string; name?: string; rings: Ring[] }
export interface Drain { k: "primary" | "secondary"; name?: string; line: P[] }
export interface Deck { k: "metro" | "road" | "foot" | "rail"; name: string; color: string; w: number; building: boolean; line: P[]; z: number[]; /** A road climbing to a bridge on a solid bank. */ fill?: boolean }
export interface Pier { at: P; h: number; generated: boolean; metro: boolean }
export interface Tree { at: P; h: number; r: number }
export interface Place { name: string; c: string; at: P }
export interface MetroLine { l: string; color: string; underground: boolean; status: number; line: P[] }
export interface Contour { e: number; line: P[] }

/** Everything known about one circular site, in local metres. Map, 3D view, checks and exports all read this. */
export interface SiteModel {
  frame: Frame; radius: number; name: string;
  buildings: Building[]; roads: Road[]; ground: Patch[]; drains: Drain[]; lostLakes: { name?: string; year?: string; rings: Ring[] }[];
  decks: Deck[]; piers: Pier[]; trees: Tree[]; places: Place[]; bus: Place[]; stations: Place[]; metro: MetroLine[]; contours: Contour[]; open: { area: number; rings: Ring[] }[];
  ward: { name: string; no?: string; corp?: string } | null;
  /** Ground height in metres above sea level at a local point. */
  elevation: (p: P) => number;
}
