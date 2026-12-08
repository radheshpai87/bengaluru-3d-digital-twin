import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { TILES } from "./files";

export interface Hit { name: string; kind: string; lon: number; lat: number }
interface Row extends Hit { key: string }
const RANK: Record<string, number> = { station: 0, ward: 1, lake: 2, locality: 1, road: 3, building: 4, place: 5 };
const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

let index: Promise<Row[]> | undefined;
const load = () => (index ??= readFile(path.join(TILES, "search.json"), "utf8")
  .then((t) => (JSON.parse(t) as [string, string, number, number][]).map(([name, kind, lon, lat]) => ({ name, kind, lon, lat, key: " " + fold(name) })))
  .catch((e) => { index = undefined; throw e; }));

/** Every query word must start a word in the name. Whole-name and prefix matches come first. */
export async function localSearch(q: string, max = 8): Promise<Hit[]> {
  const words = fold(q).split(" ").filter(Boolean);
  if (!words.length) return [];
  const full = " " + words.join(" "), out: { r: Row; s: number }[] = [];
  for (const r of await load()) {
    if (!words.every((w) => r.key.includes(" " + w))) continue;
    out.push({ r, s: (r.key === full ? -40 : r.key.startsWith(full) ? -15 : 0) + (RANK[r.kind] ?? 6) * 3 + r.key.length / 12 });
  }
  out.sort((a, b) => a.s - b.s);
  const seen = new Set<string>();
  return out.filter(({ r }) => { const k = `${r.key}|${r.kind}|${r.lon.toFixed(2)}`; return !seen.has(k) && !!seen.add(k); }).slice(0, max).map(({ r }) => ({ name: r.name, kind: r.kind, lon: r.lon, lat: r.lat }));
}
