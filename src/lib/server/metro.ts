import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { TILES } from "./files";

export interface Station { slug: string; name: string; kn: string | null; lat: number; lon: number; lines: { name: string; color: string; open: boolean; underground: boolean }[]; buildings: number; covered: number; height: number; tall: number; far: number; trees: number; green: number; heat: number; level: number; bus: number; busNames: string[]; places: Record<"education" | "health" | "food" | "shops" | "banks" | "parks", number>; near: { slug: string; name: string; m: number }[]; rank: Record<"trees" | "green" | "heat" | "far" | "buildings", number> }
interface Metro { built: string; radius: number; stations: Station[] }
let data: Promise<Metro> | undefined;
/** Facts from scripts/pipeline/13_metro.py. An empty list when the data has not been built, so the pages say so instead of failing. */
export const metro = (): Promise<Metro> => (data ??= readFile(path.join(TILES, "metro.json"), "utf8").then((t) => JSON.parse(t) as Metro).catch(() => { data = undefined; return { built: "", radius: 500, stations: [] }; }));
export const station = async (slug: string) => (await metro()).stations.find((s) => s.slug === slug);
