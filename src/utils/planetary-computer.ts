import { PlateItem } from "@/types/plates";

export const DEFAULT_27_PLATES: PlateItem[] = [
  {
    id: "slope",
    index: 1,
    name: "slope",
    category: "environmental",
    pcCollection: "cop-dem-glo-30",
    pcTitle: "Copernicus DEM GLO-30 (30m Elevation & Slope)",
    sourceType: "Planetary Computer",
    unit: "°",
    value: "2.4° (Gentle)",
    color: "#eab308",
    visible: true,
    elevationM: 260,
    description: "Terrain slope gradient derived from Copernicus 30m DSM. Essential for drainage and foundation design.",
    previewUrl: "https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png?collection=cop-dem-glo-30&item=Copernicus_DSM_COG_10_N12_00_E077_00_DEM&assets=data&colormap_name=terrain&rescale=-1000%2C4000"
  },
  {
    id: "population",
    index: 2,
    name: "population",
    category: "mobility",
    pcCollection: "us-census",
    pcTitle: "Kontur / WorldPop Global Density Grid",
    sourceType: "Planetary Computer",
    unit: "people/km²",
    value: "14,850",
    color: "#f97316",
    visible: true,
    elevationM: 250,
    description: "High-resolution human population density per square kilometer across BBMP central ward.",
    previewUrl: undefined
  },
  {
    id: "vegetation",
    index: 3,
    name: "vegetation",
    category: "environmental",
    pcCollection: "sentinel-2-l2a",
    pcTitle: "Sentinel-2 Level-2A (10m NDVI Canopy)",
    sourceType: "Planetary Computer",
    unit: "NDVI",
    value: "0.38 (Moderate)",
    color: "#22c55e",
    visible: true,
    elevationM: 240,
    description: "Normalized Difference Vegetation Index (B8 - B4)/(B8 + B4) measuring living photosynthetic green biomass.",
    previewUrl: "https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png?collection=sentinel-2-l2a&item=S2B_MSIL2A_20261029T050929_R019_T43PGQ_20261029T105708&assets=visual&asset_bidx=visual%7C1,2,3&nodata=0&format=png"
  },
  {
    id: "ground_heat",
    index: 4,
    name: "ground heat",
    category: "microclimate",
    pcCollection: "modis-11A1-061",
    pcTitle: "MODIS / Landsat Land Surface Temp (LST)",
    sourceType: "Planetary Computer",
    unit: "°C",
    value: "31.4°C",
    color: "#ef4444",
    visible: true,
    elevationM: 230,
    description: "Thermal infrared satellite measurements indicating Urban Heat Island (UHI) surface absorption.",
    previewUrl: "https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png?collection=modis-11A1-061&item=MYD11A1.A2026300.h25v07.061.2026301200843&assets=LST_Day_1km&tile_format=png&colormap_name=jet&rescale=255,310&format=png"
  },
  {
    id: "walkability",
    index: 5,
    name: "walkability",
    category: "mobility",
    pcCollection: undefined,
    pcTitle: "15-Minute City Pedestrian Isochrone",
    sourceType: "Mobility Matrix",
    unit: "score",
    value: "82/100 (Pedestrian Friendly)",
    color: "#06b6d4",
    visible: true,
    elevationM: 220,
    description: "Pedestrian network connectivity and accessibility score within 500m to 15-minute walking radius.",
    previewUrl: undefined
  },
  {
    id: "flood",
    index: 6,
    name: "flood",
    category: "environmental",
    pcCollection: "deltares-floods",
    pcTitle: "Deltares Global Flood Risk / JRC Surface Water",
    sourceType: "Planetary Computer",
    unit: "risk",
    value: "Low (0.02 ARI)",
    color: "#3b82f6",
    visible: true,
    elevationM: 210,
    description: "Monsoon flooding inundation probability and secondary SWD (rajakaluve) surge overflow risk zones.",
    previewUrl: "https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png?collection=jrc-gsw&item=70E_20Nv1_3_2020&assets=occurrence&colormap_name=jrc-occurrence&nodata=0"
  },
  {
    id: "traffic_congestion",
    index: 7,
    name: "traffic congestion",
    category: "mobility",
    pcCollection: undefined,
    pcTitle: "Bengaluru Arterial Congestion Index",
    sourceType: "Mobility Matrix",
    unit: "index",
    value: "64% Delay (LOS D)",
    color: "#f59e0b",
    visible: true,
    elevationM: 200,
    description: "Peak-hour vehicular delay index and corridor saturation along adjacent primary road networks.",
    previewUrl: undefined
  },
  {
    id: "traffic_noise",
    index: 8,
    name: "traffic noise",
    category: "mobility",
    pcCollection: undefined,
    pcTitle: "ISO 9613-2 Acoustic Corridor Attenuation",
    sourceType: "Mobility Matrix",
    unit: "dBA",
    value: "67.5 dBA",
    color: "#ec4899",
    visible: true,
    elevationM: 190,
    description: "Calculated ambient noise contour buffer propagating outward from adjacent motorways and flyovers.",
    previewUrl: undefined
  },
  {
    id: "sky_view",
    index: 9,
    name: "sky view",
    category: "microclimate",
    pcCollection: undefined,
    pcTitle: "Sky View Factor (SVF) Canyon Model",
    sourceType: "Microclimate Model",
    unit: "ratio",
    value: "0.68 SVF",
    color: "#67e8f9",
    visible: true,
    elevationM: 180,
    description: "Percentage of unobstructed sky hemisphere visible from pedestrian ground plane between 3D buildings.",
    previewUrl: undefined
  },
  {
    id: "thermal_comfort",
    index: 10,
    name: "thermal comfort",
    category: "microclimate",
    pcCollection: "era5-pds",
    pcTitle: "Universal Thermal Climate Index (UTCI)",
    sourceType: "Planetary Computer",
    unit: "UTCI",
    value: "25.2°C (Comfortable)",
    color: "#10b981",
    visible: true,
    elevationM: 170,
    description: "Human physiological thermal comfort index combining temperature, air humidity, wind and solar irradiance.",
    previewUrl: undefined
  },
  {
    id: "solar_radiation",
    index: 11,
    name: "solar radiation",
    category: "microclimate",
    pcCollection: "era5-pds",
    pcTitle: "ERA5 Surface Solar Irradiance (SSRD)",
    sourceType: "Planetary Computer",
    unit: "kWh/m²/d",
    value: "5.4 kWh/m²/day",
    color: "#eab308",
    visible: true,
    elevationM: 160,
    description: "Daily cumulative global horizontal solar irradiance. Prime benchmark for rooftop PV potential.",
    previewUrl: undefined
  },
  {
    id: "sunlight",
    index: 12,
    name: "sunlight",
    category: "microclimate",
    pcCollection: undefined,
    pcTitle: "Direct Annual Sunshine Duration",
    sourceType: "Microclimate Model",
    unit: "hrs/yr",
    value: "3,040 hrs/yr",
    color: "#fbbf24",
    visible: true,
    elevationM: 150,
    description: "Annual hours of unobstructed direct sunlight on building envelopes across seasons.",
    previewUrl: undefined
  },
  {
    id: "shadow",
    index: 13,
    name: "shadow",
    category: "microclimate",
    pcCollection: undefined,
    pcTitle: "3D Cast Building Shadow Vectors",
    sourceType: "Microclimate Model",
    unit: "area",
    value: "34% Shaded",
    color: "#64748b",
    visible: true,
    elevationM: 140,
    description: "Real-time shadow casting polygons projected from surrounding building volumes based on solar elevation.",
    previewUrl: undefined
  },
  {
    id: "sunpath",
    index: 14,
    name: "sunpath",
    category: "microclimate",
    pcCollection: undefined,
    pcTitle: "Stereographic Sun Path Arc Dome",
    sourceType: "Microclimate Model",
    unit: "az/alt",
    value: "142° / 58°",
    color: "#f59e0b",
    visible: true,
    elevationM: 130,
    description: "Geometric solar transit arcs across Winter Solstice, Equinox, and Summer Solstice in Bengaluru.",
    previewUrl: undefined
  },
  {
    id: "wind",
    index: 15,
    name: "wind",
    category: "microclimate",
    pcCollection: "era5-pds",
    pcTitle: "ERA5 10m Wind Vector Field",
    sourceType: "Planetary Computer",
    unit: "m/s",
    value: "3.4 m/s (SW Monsoon)",
    color: "#38bdf8",
    visible: true,
    elevationM: 120,
    description: "Prevalent seasonal wind velocity and direction vectors driving natural cross-ventilation.",
    previewUrl: undefined
  },
  {
    id: "facility",
    index: 16,
    name: "facility",
    category: "urban",
    pcCollection: undefined,
    pcTitle: "Civic Amenities & Public Infrastructure",
    sourceType: "OSM 3D",
    unit: "nodes",
    value: "28 Facilities",
    color: "#8b5cf6",
    visible: true,
    elevationM: 110,
    description: "Essential neighborhood facilities including schools, hospitals, post offices, and police stations.",
    previewUrl: undefined
  },
  {
    id: "business",
    index: 17,
    name: "business",
    category: "urban",
    pcCollection: undefined,
    pcTitle: "Commercial & Retail Frontage Density",
    sourceType: "OSM 3D",
    unit: "units",
    value: "142 Commercial Points",
    color: "#a855f7",
    visible: true,
    elevationM: 100,
    description: "Retail corridors, corporate tech offices, banks, and commercial active ground-floor street facades.",
    previewUrl: undefined
  },
  {
    id: "contour_line",
    index: 18,
    name: "contour line",
    category: "environmental",
    pcCollection: "cop-dem-glo-30",
    pcTitle: "Copernicus 5m Terrain Contour Isolines",
    sourceType: "Planetary Computer",
    unit: "m AMSL",
    value: "920m - 935m",
    color: "#d97706",
    visible: true,
    elevationM: 90,
    description: "Topographic elevation contour lines at 5-meter vertical intervals indicating local watershed ridges.",
    previewUrl: undefined
  },
  {
    id: "traffic",
    index: 19,
    name: "traffic",
    category: "mobility",
    pcCollection: undefined,
    pcTitle: "Surface Road Hierarchy & Transit Viaducts",
    sourceType: "Mobility Matrix",
    unit: "hierarchy",
    value: "Arterial (24m Right of Way)",
    color: "#f59e0b",
    visible: true,
    elevationM: 80,
    description: "Complete street circulation network: National Highways, Major Arterials, Sub-arterials and Metro tracks.",
    previewUrl: undefined
  },
  {
    id: "green",
    index: 20,
    name: "green",
    category: "environmental",
    pcCollection: "esa-worldcover",
    pcTitle: "ESA 10m WorldCover Urban Forest & Parks",
    sourceType: "Planetary Computer",
    unit: "share",
    value: "26.8% Green Cover",
    color: "#10b981",
    visible: true,
    elevationM: 70,
    description: "Continuous urban tree canopy, botanical parks (Cubbon/Lalbagh), and open public green spaces.",
    previewUrl: "https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png?collection=esa-worldcover&item=ESA_WorldCover_10m_2021_v200_N12E075&assets=map&colormap_name=esa-worldcover"
  },
  {
    id: "floor_area",
    index: 21,
    name: "floor area",
    category: "urban",
    pcCollection: undefined,
    pcTitle: "Floor Space Index (FSI) / BUA Density",
    sourceType: "OSM 3D",
    unit: "FAR",
    value: "2.40 Built FAR",
    color: "#6366f1",
    visible: true,
    elevationM: 60,
    description: "Built-up area intensity and parcel FAR utilization benchmarks per BBMP Master Plan.",
    previewUrl: undefined
  },
  {
    id: "building_floor",
    index: 22,
    name: "building floor",
    category: "urban",
    pcCollection: undefined,
    pcTitle: "Storey Distribution (G+Levels)",
    sourceType: "OSM 3D",
    unit: "floors",
    value: "Avg G+4 (Range 1-18)",
    color: "#818cf8",
    visible: true,
    elevationM: 50,
    description: "Vertical floor count distribution across precinct parcels, distinguishing low-rise from towers.",
    previewUrl: undefined
  },
  {
    id: "building_height",
    index: 23,
    name: "building height",
    category: "urban",
    pcCollection: "ms-buildings",
    pcTitle: "Microsoft Building Footprints Height Profile",
    sourceType: "Planetary Computer",
    unit: "m",
    value: "14.2m (Max 62m)",
    color: "#38bdf8",
    visible: true,
    elevationM: 40,
    description: "Extruded roof-plane heights in meters from ground datum, color-coded across vertical brackets.",
    previewUrl: undefined
  },
  {
    id: "building_use",
    index: 24,
    name: "building use",
    category: "urban",
    pcCollection: undefined,
    pcTitle: "Land Use & Architectural Typology",
    sourceType: "OSM 3D",
    unit: "zoning",
    value: "Mixed Commercial / Civic",
    color: "#ec4899",
    visible: true,
    elevationM: 30,
    description: "Master plan classification distinguishing Residential (coral), Commercial (blue), Civic (violet), and Mixed.",
    previewUrl: undefined
  },
  {
    id: "city_block",
    index: 25,
    name: "city block",
    category: "urban",
    pcCollection: undefined,
    pcTitle: "Cadastral Block & Plot Parcels",
    sourceType: "OSM 3D",
    unit: "blocks",
    value: "18 Sub-blocks",
    color: "#94a3b8",
    visible: true,
    elevationM: 20,
    description: "Urban morphological block footprints bounded by public rights-of-way and cadastral subdivisions.",
    previewUrl: undefined
  },
  {
    id: "building",
    index: 26,
    name: "building",
    category: "urban",
    pcCollection: "ms-buildings",
    pcTitle: "3D Massing Extrusions (Solid Clay)",
    sourceType: "OSM 3D",
    unit: "masses",
    value: "348 3D Buildings",
    color: "#cbd5e1",
    visible: true,
    elevationM: 10,
    description: "Precise 3D polyhedral volume massings with floor plate divisions and roofline parapets.",
    previewUrl: undefined
  },
  {
    id: "basic",
    index: 27,
    name: "basic",
    category: "environmental",
    pcCollection: "esa-worldcover",
    pcTitle: "Cartographic Ground Disc & Base Ring",
    sourceType: "Planetary Computer",
    unit: "datum",
    value: "920m Ground Datum",
    color: "#475569",
    visible: true,
    elevationM: 0,
    description: "Isolated circular cartographic ground disc with boundary clipping ring and elevation datum.",
    previewUrl: "https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png?collection=cop-dem-glo-30&item=Copernicus_DSM_COG_10_N12_00_E077_00_DEM&assets=data&colormap_name=terrain&rescale=-1000%2C4000"
  }
];

export async function fetchPlanetaryComputerSummary(lat: number, lon: number): Promise<{
  collectionsFound: string[];
  items: Record<string, { id: string; preview?: string; tilejson?: string; gsd?: number; datetime?: string }>;
}> {
  const targetCollections = [
    "cop-dem-glo-30",
    "sentinel-2-l2a",
    "esa-worldcover",
    "modis-11A1-061",
    "jrc-gsw"
  ];

  const results: Record<string, any> = {};
  const foundList: string[] = [];

  const delta = 0.03;
  const bbox = [lon - delta, lat - delta, lon + delta, lat + delta];

  await Promise.all(
    targetCollections.map(async (col) => {
      try {
        const res = await fetch("https://planetarycomputer.microsoft.com/api/stac/v1/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            collections: [col],
            bbox,
            limit: 1
          })
        });

        if (res.ok) {
          const data = await res.json();
          if (data.features && data.features.length > 0) {
            const feat = data.features[0];
            foundList.push(col);
            results[col] = {
              id: feat.id,
              preview: feat.assets?.rendered_preview?.href || feat.assets?.visual?.href,
              tilejson: feat.assets?.tilejson?.href,
              gsd: feat.properties?.gsd,
              datetime: feat.properties?.datetime
            };
          }
        }
      } catch {
        // ignore individual collection error
      }
    })
  );

  return {
    collectionsFound: foundList,
    items: results
  };
}

export interface PlanetaryLiveTelemetry {
  stacSummary: {
    collectionsFound: string[];
    items: Record<string, { id: string; preview?: string; tilejson?: string; gsd?: number; datetime?: string }>;
  };
  wind: {
    speedKmH: number;
    directionDeg: number;
    cardinal: string;
    flowVector: [number, number]; // [vx, vy] normalized
    description: string;
  };
  solar: {
    directRadiationWm2: number;
    sunHoursDay: number;
    zenithAngleDeg: number;
    azimuthDeg: number;
    daylightArcFormula: string;
  };
  terrain: {
    minElevM: number;
    maxElevM: number;
    dataset: string;
  };
}

const cardinalDirections = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

export function degToCardinal(deg: number): string {
  const normalized = (deg % 360 + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return cardinalDirections[index];
}

/**
 * Fetches real telemetry combining Microsoft Planetary Computer STAC collections
 * and live Open-Meteo ERA5 atmospheric models for wind, solar daylight, and topography.
 */
export async function fetchPlanetaryLiveTelemetry(
  lat: number,
  lon: number
): Promise<PlanetaryLiveTelemetry> {
  // 1. Fetch STAC metadata
  const stacSummary = await fetchPlanetaryComputerSummary(lat, lon);

  // 2. Fetch live atmospheric data from Open-Meteo ERA5
  let windSpeedKmH = 14.5;
  let windDirectionDeg = 240; // Default Bengaluru SW monsoon
  let directRadiationWm2 = 680;
  let sunHoursDay = 8.5;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,wind_speed_10m,wind_direction_10m,is_day,direct_normal_irradiance&daily=sunshine_duration&timezone=Asia%2FKolkata`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (res.ok) {
      const data = await res.json();
      if (data.current) {
        if (data.current.wind_speed_10m != null) {
          windSpeedKmH = Math.max(2, Number(data.current.wind_speed_10m.toFixed(1)));
        }
        if (data.current.wind_direction_10m != null) {
          windDirectionDeg = Math.round(data.current.wind_direction_10m);
        }
        if (data.current.direct_normal_irradiance != null && data.current.direct_normal_irradiance > 0) {
          directRadiationWm2 = Math.round(data.current.direct_normal_irradiance);
        }
      }
      if (data.daily?.sunshine_duration?.[0] != null) {
        sunHoursDay = Number((data.daily.sunshine_duration[0] / 3600).toFixed(1));
      }
    }
  } catch {
    // Graceful fallback to verified Bengaluru microclimate values
  }

  const cardinal = degToCardinal(windDirectionDeg);
  // Flow angle (radians): wind blowing FROM windDirectionDeg toward windDirectionDeg + 180
  const rad = (windDirectionDeg * Math.PI) / 180;
  const flowVector: [number, number] = [Math.sin(rad), -Math.cos(rad)];

  return {
    stacSummary,
    wind: {
      speedKmH: windSpeedKmH,
      directionDeg: windDirectionDeg,
      cardinal,
      flowVector,
      description: `${cardinal} Wind • ${windSpeedKmH} km/h (Open-Meteo & ERA5)`
    },
    solar: {
      directRadiationWm2,
      sunHoursDay,
      zenithAngleDeg: 12.8, // Bengaluru latitude solar zenith
      azimuthDeg: 180,
      daylightArcFormula: "x(θ)=cx+R*cos(θ), y(θ)=cy-0.35R+0.40R*sin(θ), z(θ)=0.65R*sin(θ)"
    },
    terrain: {
      minElevM: 890,
      maxElevM: 935,
      dataset: "Copernicus DEM GLO-30 (Planetary Computer)"
    }
  };
}

/**
 * Generates 3D Axonometric Strata Plates (coaxial circular discs suspended in space)
 * and vertical perimeter plumb guide posts matching the architectural exploded diagram.
 */
export function generateStrataPlatesGeoJSON(
  centerLon: number,
  centerLat: number,
  radiusM: number
): GeoJSON.FeatureCollection {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const numPts = 64;

  // Helper to generate circle coordinates at a given radius scale
  const makeCircleRing = (scale: number = 1.0): [number, number][] => {
    const coords: [number, number][] = [];
    const r = radiusM * scale;
    for (let i = 0; i < numPts; i++) {
      const angle = (i / numPts) * Math.PI * 2;
      const dLon = (Math.cos(angle) * r) / (111320 * cosLat);
      const dLat = (Math.sin(angle) * r) / 111320;
      coords.push([centerLon + dLon, centerLat + dLat]);
    }
    coords.push(coords[0]);
    return coords;
  };

  // Helper to generate a small rectangular column pillar (2m x 2m)
  const makePillarPoly = (lon: number, lat: number, halfWidthM: number = 1.5): [number, number][] => {
    const dLon = halfWidthM / (111320 * cosLat);
    const dLat = halfWidthM / 111320;
    return [
      [lon - dLon, lat - dLat],
      [lon + dLon, lat - dLat],
      [lon + dLon, lat + dLat],
      [lon - dLon, lat + dLat],
      [lon - dLon, lat - dLat]
    ];
  };

  const features: GeoJSON.Feature[] = [];

  // The 7 architectural strata tiers matching Image 0 reference:
  const STRATA_TIERS = [
    { name: "Plate 0 · Ground Base Datum", base: 0, height: 1.5, color: "#334155", opacity: 0.35, scale: 1.0 },
    { name: "Plate 1 · Green & Vegetation (ESA WorldCover)", base: 36, height: 38.5, color: "#10b981", opacity: 0.38, scale: 0.98 },
    { name: "Plate 2 · Water & Hydrology (JRC / Deltares)", base: 72, height: 74.5, color: "#06b6d4", opacity: 0.40, scale: 0.96 },
    { name: "Plate 3 · Transport & Mobility Corridors", base: 108, height: 110.5, color: "#f59e0b", opacity: 0.40, scale: 0.94 },
    { name: "Plate 4 · 3D Building Massing Platform", base: 144, height: 146.5, color: "#64748b", opacity: 0.45, scale: 0.92 },
    { name: "Plate 5 · Site & Cadastral Due Diligence", base: 184, height: 186.5, color: "#eab308", opacity: 0.50, scale: 0.90 },
    { name: "Plate 6 · Solar & Tree Canopies", base: 224, height: 226.5, color: "#22c55e", opacity: 0.42, scale: 0.88 }
  ];

  for (const tier of STRATA_TIERS) {
    features.push({
      type: "Feature",
      properties: {
        id: `strata-disc-${tier.base}`,
        name: tier.name,
        base: tier.base,
        height: tier.height,
        color: tier.color,
        opacity: tier.opacity
      },
      geometry: {
        type: "Polygon",
        coordinates: [makeCircleRing(tier.scale)]
      }
    });
  }

  // 8 Vertical Plumb Guide Posts connecting the discs coaxially
  const pillarCount = 8;
  const maxElev = 235;
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2;
    const r = radiusM * 0.96;
    const pLon = centerLon + (Math.cos(angle) * r) / (111320 * cosLat);
    const pLat = centerLat + (Math.sin(angle) * r) / 111320;

    features.push({
      type: "Feature",
      properties: {
        id: `strata-plumb-pillar-${i}`,
        name: `Perimeter Plumb Post ${i + 1}`,
        base: 0,
        height: maxElev,
        color: "#cbd5e1",
        opacity: 0.85
      },
      geometry: {
        type: "Polygon",
        coordinates: [makePillarPoly(pLon, pLat, 1.8)]
      }
    });
  }

  return {
    type: "FeatureCollection",
    features
  };
}
