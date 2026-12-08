import { member } from "@/lib/server/auth";
import { cached, clientIp, limit, route, upstream } from "@/lib/server/http";
import { localSearch, type Hit } from "@/lib/server/search";
import { BOUNDS, inRegion } from "@/lib/region";

export const dynamic = "force-dynamic";

/** Our own index answers as you type. `deep=1` (Enter key) also asks OSM Nominatim, which does not allow autocomplete. */
export const GET = route(async (req) => {
  await member();
  const p = new URL(req.url).searchParams, q = (p.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return { hits: [] };
  const m = q.match(/^(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)$/);
  if (m && inRegion(+m[2], +m[1])) return { hits: [{ name: `${m[1]}, ${m[2]}`, kind: "coordinates", lat: +m[1], lon: +m[2] }] };
  const hits = await localSearch(q);
  if (hits.length || p.get("deep") !== "1") return { hits };
  await limit(`geocode:${clientIp(req)}`, 30, 300);
  return cached(`geo:${q.toLowerCase()}`, 30 * 86400, async () => {
    await limit("geocode:all", 1, 1);
    const r = await upstream<{ display_name: string; lat: string; lon: string }[]>(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&bounded=1&viewbox=${BOUNDS.west},${BOUNDS.north},${BOUNDS.east},${BOUNDS.south}&q=${encodeURIComponent(q)}`,
      { headers: { "User-Agent": "Naksha3D/2.0" } }, "address service");
    return { hits: r.map((x): Hit => ({ name: x.display_name.split(",").slice(0, 3).join(","), kind: "address", lat: +x.lat, lon: +x.lon })) };
  });
});
