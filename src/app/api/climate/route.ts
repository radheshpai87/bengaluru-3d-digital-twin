import { member } from "@/lib/server/auth";
import { cached, clientIp, HttpError, limit, route, upstream } from "@/lib/server/http";
import { inRegion } from "@/lib/region";
import { summariseClimate, type HourlyArchive } from "@/lib/geo/climate";

export const dynamic = "force-dynamic";

/** Three years of hourly ERA5 reanalysis, reduced to a wind rose and monthly normals. */
export const GET = route(async (req) => {
  await member();
  const q = new URL(req.url).searchParams, lat = Number(q.get("lat")), lon = Number(q.get("lon"));
  if (!inRegion(lon, lat)) throw new HttpError(400, "That point is outside Bengaluru Urban and Bengaluru North.");
  await limit(`climate:${clientIp(req)}`, 60, 600);
  const la = (Math.round(lat * 10) / 10).toFixed(1), lo = (Math.round(lon * 10) / 10).toFixed(1), y = new Date().getFullYear();
  return cached(`climate2:${la},${lo}:${y}`, 60 * 86400, async () => {
    const d = await upstream<{ hourly: HourlyArchive }>(`https://archive-api.open-meteo.com/v1/archive?latitude=${la}&longitude=${lo}&start_date=${y - 3}-01-01&end_date=${y - 1}-12-31&hourly=temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,direct_radiation,diffuse_radiation&timezone=Asia%2FKolkata&wind_speed_unit=ms`, undefined, "climate archive");
    return { years: [y - 3, y - 1], source: "ERA5 via Open-Meteo", ...summariseClimate(d.hourly) };
  });
});
