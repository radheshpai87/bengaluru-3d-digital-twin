import { boot } from "../boot";
import { CENTER, inRegion } from "../region";
import { toMercator } from "./geometry";
import { archive } from "./range";

const W = 2 * 20037508.342789244;
/** Starts fetching the first view while the app's own code is still on its way. The map then finds its tiles already here. */
export function warm() {
  const q = new URLSearchParams(location.search), lon = Number(q.get("lon")), lat = Number(q.get("lat")), here = inRegion(lon, lat), site = here && q.has("r"), z = here ? 15 : 14, s = W / 2 ** z, [mx, my] = toMercator(here ? lon : CENTER.lon, here ? lat : CENTER.lat), x = Math.floor((mx + W / 2) / s), y = Math.floor((W / 2 - my) / s), city = archive("/tiles/bengaluru.pmtiles"), quiet = () => {};
  boot.say(site ? "Loading this place" : "Loading the city"); void archive(site ? "/tiles/ground.pmtiles" : "/tiles/terrain.pmtiles").getHeader().catch(quiet);
  if (site) { void city.getZxy(z, x, y).catch(quiet); return; } for (const a of [0, -1, 1]) for (const b of [0, -1, 1]) void city.getZxy(z, x + a, y + b).catch(quiet);
}
