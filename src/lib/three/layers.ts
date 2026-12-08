/** Kept apart from SiteScene so the rest of the app can name layers without loading three.js. Bottom to top when exploded. */
export const LAYERS = ["land", "green", "water", "roads", "transit", "buildings", "trees"] as const;
export type LayerKey = (typeof LAYERS)[number];
export const LAYER_LABEL: Record<LayerKey, string> = { land: "Ground", green: "Parks and land use", water: "Lakes and drains", roads: "Roads", transit: "Metro and flyovers", buildings: "Buildings", trees: "Trees" };

/** Plates that only exist in the exploded view. `from` says where the picture comes from and what it cannot tell you. */
export const ANALYSIS = {
  under: { label: "Underground", group: "Underground", from: "Real routes: stormwater drains from MOD Foundation, metro tunnels from OpenStreetMap, and BWSSB sewers where this server has them. No depth survey is published, so depths are typical ones, and pipes are drawn thicker than life." },
  blocks: { label: "City blocks", group: "Buildings", from: "Land enclosed by mapped streets. These are not survey or ownership boundaries." },
  use: { label: "Building use", group: "Buildings", from: "Overture and OpenStreetMap. Where a building has no use of its own, the land use around it is taken." },
  height: { label: "Building height", group: "Buildings", from: "Mapped where known, otherwise Google's 2023 satellite estimate: typically within 3 m, and about 11 m for towers." },
  floors: { label: "Floors", group: "Buildings", from: "Height divided by 3.2 m a storey. An estimate, not a count." },
  density: { label: "Floor area", group: "Buildings", from: "Estimated floors over ground area, streets included, in 50 m squares. Not the plot ratio used for a sanction." },
  business: { label: "Business", group: "Places", from: "Overture Places. Small shops are often missing." },
  facility: { label: "Facilities", group: "Places", from: "Overture Places, BMTC stops and Namma Metro stations." },
  walk: { label: "Walking time", group: "Places", from: "Along mapped streets from the middle of the site, at 4.8 km/h. Streets outside the circle are not used." },
  traffic: { label: "Traffic", group: "Places", from: "A simulation on mapped streets, one-way rules and signals. Nobody publishes counts for these streets, so vehicles follow the registered mix and are tuned until main roads run at the city speed TomTom measured for that hour in 2025. How many are out at each hour follows 24-hour counts on nine Bengaluru roads. Read it for where queues form, not for exact numbers." },
  people: { label: "People", group: "Places", from: "A rough estimate. The region\u2019s 2025 total, from the European Commission\u2019s GHS-POP, shared over the floor area of homes. Crowded neighbourhoods have less space per person, so they are undercounted." },
  contours: { label: "Contours", group: "Ground", from: "Copernicus GLO-30 terrain, a line every 5 m." },
  slope: { label: "Slope", group: "Ground", from: "Copernicus GLO-30 at about 37 m, so walls and cuttings do not show." },
  flood: { label: "Waterlogging", group: "Ground", from: "Naksha 3D's ranking for the rainfall set in the Water panel. It is not a flood forecast." },
  heat: { label: "Ground heat", group: "Ground", from: "Landsat 8 and 9 surface temperature on clear mornings, March to May 2026. Ground and roofs, not air. True detail is about 100 m." },
  vegetation: { label: "Vegetation", group: "Ground", from: "Sentinel-2 greenness (NDVI), January to April 2026, at about 20 m." },
  shadow: { label: "Shadow now", group: "Sun and wind", from: "Buildings and trees in this site, for the date and time set in the Sun panel." },
  sunlight: { label: "Hours of sun", group: "Sun and wind", from: "Clear-sky hours on the ground for the date in the Sun panel. Buildings outside the circle are not counted." },
  sky: { label: "Open sky", group: "Sun and wind", from: "Sky view factor: the part of the sky you can see standing there, worked out from building and tree heights." },
  roofs: { label: "Roof sun", group: "Sun and wind", from: "ERA5 sunshine for the last three full years, less the shade from neighbours and trees. Roofs are taken as flat." },
  wind: { label: "Wind", group: "Sun and wind", from: "ERA5 for the last three full years, at 10 m. Regional wind: it does not model flow between these buildings." },
  sunpath: { label: "Sun path", group: "Sun and wind", from: "Worked out for this spot. Red is 21 June, yellow 20 March, blue 21 December." },
} as const;
export type AnalysisKey = keyof typeof ANALYSIS;
export const ANALYSES = Object.keys(ANALYSIS) as AnalysisKey[];
export type PlateKey = LayerKey | AnalysisKey;
/** Bottom to top: what lies underground, the model, then everything read from it. */
export const PLATES: PlateKey[] = ["under", ...LAYERS, ...ANALYSES.filter((k) => k !== "under")];
export const plateLabel = (k: PlateKey) => (k in ANALYSIS ? ANALYSIS[k as AnalysisKey].label : LAYER_LABEL[k as LayerKey]);
export const GROUPS = ["Underground", "Buildings", "Places", "Ground", "Sun and wind"] as const;

export const SETS = {
  model: { label: "Model only", keys: ["under"] as AnalysisKey[] },
  site: { label: "Buildings and places", keys: ANALYSES.filter((k) => ["Underground", "Buildings", "Places"].includes(ANALYSIS[k].group)) },
  climate: { label: "Ground, sun and wind", keys: ANALYSES.filter((k) => ["Underground", "Ground", "Sun and wind"].includes(ANALYSIS[k].group)) },
  all: { label: "Everything", keys: ANALYSES },
};
export type SetKey = keyof typeof SETS;
export const pick = (keys: readonly AnalysisKey[]) => Object.fromEntries(ANALYSES.map((k) => [k, keys.includes(k)])) as Record<AnalysisKey, boolean>;

/** One tower, or every plate laid out beside the others. */
export type Layout = "tower" | "grid";
/** How many columns make n round plates largest on a w x h screen. */
export function columns(n: number, w: number, h: number, gap: number, tilt: number) {
  let best = 1, size = 0;
  for (let c = 1; c <= 7; c++) { const rows = Math.ceil(n / c), k = Math.min(w / (c * 2.3), h / ((rows - 1) * gap * Math.cos(tilt) + 2 * Math.sin(tilt) + 0.4)); if (k > size) { size = k; best = c; } }
  return best;
}
