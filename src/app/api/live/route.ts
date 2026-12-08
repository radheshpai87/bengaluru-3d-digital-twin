import { member } from "@/lib/server/auth";
import { cached, clientIp, HttpError, limit, route, upstream } from "@/lib/server/http";
import { inRegion } from "@/lib/region";

export const dynamic = "force-dynamic";

interface Weather { current: Record<string, number>; hourly: { time: string[]; precipitation: number[]; precipitation_probability: number[] }; daily: { precipitation_sum: number[]; sunrise: string[]; sunset: string[] } }
interface Air { current: Record<string, number> }

const bare = ({ time: _t, interval: _i, ...rest }: Record<string, number>) => { void _t; void _i; return rest; };
/** Current weather, 48 h rain outlook and air quality from Open-Meteo, shared per ~5 km cell for 10 minutes. */
export const GET = route(async (req) => {
  await member();
  const q = new URL(req.url).searchParams, lat = Number(q.get("lat")), lon = Number(q.get("lon"));
  if (!inRegion(lon, lat)) throw new HttpError(400, "That point is outside Bengaluru Urban and Bengaluru North.");
  await limit(`live:${clientIp(req)}`, 600, 600);
  const la = (Math.round(lat * 20) / 20).toFixed(2), lo = (Math.round(lon * 20) / 20).toFixed(2);
  return cached(`live:${la},${lo}`, 600, async () => {
    const [w, air] = await Promise.all([
      upstream<Weather>(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m&hourly=precipitation,precipitation_probability&daily=precipitation_sum,sunrise,sunset&forecast_days=2&timezone=Asia%2FKolkata&wind_speed_unit=ms`, undefined, "weather service"),
      upstream<Air>(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${la}&longitude=${lo}&current=us_aqi,pm2_5,pm10&timezone=Asia%2FKolkata`, undefined, "air quality service").catch(() => null),
    ]);
    return {
      at: new Date().toISOString(), weather: bare(w.current), air: air ? bare(air.current) : null, sunrise: w.daily.sunrise[0], sunset: w.daily.sunset[0],
      rainToday: w.daily.precipitation_sum[0], rainTomorrow: w.daily.precipitation_sum[1],
      hourly: w.hourly.time.map((t, i) => ({ t, mm: w.hourly.precipitation[i], p: w.hourly.precipitation_probability[i] })),
    };
  });
});
