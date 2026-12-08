import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { member } from "@/lib/server/auth";
import { TILES } from "@/lib/server/files";
import { route } from "@/lib/server/http";
import { metro, type Station } from "@/lib/server/metro";

export const dynamic = "force-dynamic";
const brief = (s: Station) => ({ station: s.name, lines: s.lines.map((l) => `${l.name}${l.open ? "" : " (not open yet)"}`), within_500_m: { buildings: s.buildings, ground_covered_percent: Math.round(s.covered * 100), typical_height_m: s.height, tallest_m: s.tall, floor_area_ratio: s.far, trees: s.trees, green_percent: Math.round(s.green * 100), ground_heat_c: s.heat, bus_stops: s.bus, places: s.places }, rank_among_stations: s.rank, next_stations: s.near.slice(0, 3).map((n) => `${n.name}, ${n.m} m`) });
/** Facts about the whole map and about metro station areas, for the copilot. */
export const GET = route(async (req) => {
  await member(); const q = new URL(req.url).searchParams.get("metro");
  if (q !== null) { const { stations } = await metro(), t = q.trim().toLowerCase().slice(0, 80), by = (f: (s: Station) => number) => [...stations].sort((a, b) => f(b) - f(a)).slice(0, 4).map((s) => s.name); if (!t) return { stations: stations.length, most_trees: by((s) => s.trees), most_floor_area: by((s) => s.far), warmest_ground: by((s) => s.heat), coolest_ground: by((s) => -s.heat), most_buildings: by((s) => s.buildings) }; const f = stations.filter((s) => s.name.toLowerCase().includes(t)).slice(0, 2); return f.length ? f.map(brief) : { error: "No metro station has that name" }; }
  const m = JSON.parse(await readFile(path.join(TILES, "meta.json"), "utf8")) as { built: string; counts: Record<string, number>; heights: { median_abs_error_m: number; checked_against: number } };
  return { area: "Bengaluru Urban and Bengaluru North (formerly Rural)", built: m.built.slice(0, 10), counts: m.counts, height_error: `typically ${m.heights.median_abs_error_m} m, checked on ${m.heights.checked_against} buildings; about 11 m for towers`, sources: { buildings_roads_places: "OpenStreetMap, Google and Microsoft through Overture Maps", heights: "Google Open Buildings satellite estimates 2023, mapped heights where they exist", trees: "Meta and WRI 1 m canopy height", drains_lakes_wards: "MOD Foundation, from city records", ground: "Copernicus 30 m", heat_and_greenery: "Landsat and Sentinel-2", people: "rough estimate from GHS-POP totals", weather: "Open-Meteo, ERA5", traffic: "a simulation tuned to TomTom 2025 speeds", sewers: existsSync(path.join(TILES, "pipes.pmtiles")) ? "BWSSB sewer lines through OpenCity, with real diameters and typical depths" : "not on this server" }, not_in_the_map: ["land ownership, title or disputes", "zoning and permitted floor area ratio", "property prices and rents", "live traffic", "water supply and power lines", "noise", "crime", "building age and condition", "names of residents"] };
});
