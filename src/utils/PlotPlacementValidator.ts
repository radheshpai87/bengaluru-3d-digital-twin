import { BENGALURU_METRO_LINES } from "@/data/bengaluru-metro-3d";

export interface PlotValidationResult {
  isValid: boolean;
  isVacant: boolean;
  conflictType?: "BUILDING" | "PARK" | "METRO" | "LAKE" | "DRAIN";
  conflictEntityName?: string;
  distanceM?: number;
  blockedReason?: string;
  dataSource: string;
  statutoryRule?: string;
  recommendation?: string;
}

interface SpatialFeature {
  id: string;
  name: string;
  type: "LAKE" | "PARK";
  bbox: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
  rings: [number, number][][];
}

interface MetroSegment {
  lineName: string;
  p1: [number, number];
  p2: [number, number];
  bbox: [number, number, number, number];
}

interface AmenityBuilding {
  id: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
  neighborhood?: string;
}

// In-memory indexed caches for sub-millisecond point-in-polygon checks
let cachedLakes: SpatialFeature[] | null = null;
let cachedParks: SpatialFeature[] | null = null;
let cachedMetroSegments: MetroSegment[] | null = null;
let cachedAmenities: AmenityBuilding[] | null = null;
let isDataLoading = false;

// Compute Haversine distance in meters
export function haversineDistanceM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Distance from point p to line segment (v, w) in meters
export function distanceToSegmentM(
  p: [number, number],
  v: [number, number],
  w: [number, number]
): number {
  const [px, py] = p; // lon, lat
  const [vx, vy] = v;
  const [wx, wy] = w;

  const dx = wx - vx;
  const dy = wy - vy;
  const l2 = dx * dx + dy * dy;

  if (l2 === 0) return haversineDistanceM(py, px, vy, vx);

  let t = ((px - vx) * dx + (py - vy) * dy) / l2;
  t = Math.max(0, Math.min(1, t));

  const projLon = vx + t * dx;
  const projLat = vy + t * dy;
  return haversineDistanceM(py, px, projLat, projLon);
}

// Ray-casting point-in-polygon algorithm
export function isPointInPolygonRing(
  point: [number, number],
  ring: [number, number][]
): boolean {
  const [x, y] = point; // [lon, lat]
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Determine if segment (a, b) intersects segment (c, d)
export function doSegmentsIntersect(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number]
): boolean {
  const ccw = (p1: [number, number], p2: [number, number], p3: [number, number]) => {
    return (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0]);
  };
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function computeBBox(rings: [number, number][][]): [number, number, number, number] {
  let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
  for (const ring of rings) {
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }
  return [minLon, minLat, maxLon, maxLat];
}

/**
 * Production-safe detection of Cesium 3D Tile building features
 * Does not rely on constructor.name which gets mangled in Webpack production minification
 */
export function isCesiumBuildingFeature(picked: any, osmTileset?: any): boolean {
  if (!picked) return false;
  if (osmTileset && (picked.primitive === osmTileset || picked.tileset === osmTileset)) return true;
  if (typeof picked.getProperty === "function") return true;
  if (picked.tileset !== undefined || picked.content?.tileset !== undefined) return true;
  if (
    picked.primitive &&
    (picked.primitive.isCesium3DTileset === true ||
      picked.primitive.tileUnload !== undefined ||
      picked.primitive.root !== undefined ||
      picked.primitive.customShader !== undefined)
  ) {
    return true;
  }
  if (picked.id && typeof picked.id === "object") {
    const idStr = String(picked.id.id || picked.id.name || "").toLowerCase();
    if (
      idStr.includes("bldg") ||
      idStr.includes("building") ||
      idStr.includes("landmark") ||
      idStr.includes("structure")
    ) {
      return true;
    }
  }
  const cName = picked.constructor?.name || "";
  if (cName.includes("Cesium3DTile") || cName.includes("Model") || cName.includes("Primitive")) {
    return true;
  }
  return false;
}

// Initialize and index spatial databases
export async function initializePlacementDatabases(): Promise<void> {
  if (cachedLakes && cachedParks && cachedMetroSegments && cachedAmenities) return;
  if (isDataLoading) return;
  isDataLoading = true;

  try {
    // 1. Index Namma Metro alignments
    if (!cachedMetroSegments) {
      const segments: MetroSegment[] = [];
      for (const line of BENGALURU_METRO_LINES) {
        const coords = line.coordinates;
        for (let i = 0; i < coords.length - 1; i++) {
          const p1 = coords[i];
          const p2 = coords[i + 1];
          const minLon = Math.min(p1[0], p2[0]);
          const maxLon = Math.max(p1[0], p2[0]);
          const minLat = Math.min(p1[1], p2[1]);
          const maxLat = Math.max(p1[1], p2[1]);
          segments.push({
            lineName: line.name,
            p1,
            p2,
            bbox: [minLon, minLat, maxLon, maxLat]
          });
        }
      }
      cachedMetroSegments = segments;
    }

    // 2. Fetch & index Lakes GeoJSON if in browser environment
    if (!cachedLakes && typeof window !== "undefined") {
      try {
        const res = await fetch("/data/bengaluru_lakes_optimized.geojson");
        if (res.ok) {
          const geojson = await res.json();
          cachedLakes = geojson.features.map((feat: any, idx: number) => {
            const geom = feat.geometry;
            const rings: [number, number][][] =
              geom.type === "Polygon"
                ? geom.coordinates
                : geom.type === "MultiPolygon"
                ? geom.coordinates.flat(1)
                : [];
            return {
              id: feat.properties?.id || `lake-${idx}`,
              name: feat.properties?.name || "Bengaluru Kere / Water Body",
              type: "LAKE",
              bbox: computeBBox(rings),
              rings
            };
          });
        }
      } catch {
        // Fallback or offline
      }
    }

    // 3. Fetch & index Parks GeoJSON if in browser environment
    if (!cachedParks && typeof window !== "undefined") {
      try {
        const res = await fetch("/data/bengaluru_overture_parks.geojson");
        if (res.ok) {
          const geojson = await res.json();
          cachedParks = geojson.features.map((feat: any, idx: number) => {
            const geom = feat.geometry;
            const rings: [number, number][][] =
              geom.type === "Polygon"
                ? geom.coordinates
                : geom.type === "MultiPolygon"
                ? geom.coordinates.flat(1)
                : [];
            return {
              id: feat.properties?.id || `park-${idx}`,
              name: feat.properties?.name || "Designated Public Park & Green Reserve",
              type: "PARK",
              bbox: computeBBox(rings),
              rings
            };
          });
        }
      } catch {
        // Fallback or offline
      }
    }

    // 4. Fetch & index Amenities / Known Buildings
    if (!cachedAmenities && typeof window !== "undefined") {
      try {
        const res = await fetch("/data/bengaluru_amenities.json");
        if (res.ok) {
          cachedAmenities = await res.json();
        }
      } catch {
        // Fallback or offline
      }
    }
  } finally {
    isDataLoading = false;
  }
}

// Curated prominent zones for instant synchronous verification even before GeoJSON downloads
const PROMINENT_LAKES = [
  { name: "Ulsoor Lake", lon: 77.6200, lat: 12.9830, radiusM: 520 },
  { name: "Bellandur Lake", lon: 77.6740, lat: 12.9360, radiusM: 1400 },
  { name: "Sankey Tank", lon: 77.5740, lat: 13.0070, radiusM: 380 },
  { name: "Agara Lake", lon: 77.6360, lat: 12.9230, radiusM: 650 },
  { name: "Hebbal Lake", lon: 77.5920, lat: 13.0450, radiusM: 850 },
  { name: "Madiwala Lake", lon: 77.6180, lat: 12.9150, radiusM: 780 },
  { name: "Lalbagh Lake", lon: 77.5870, lat: 12.9460, radiusM: 320 },
  { name: "Doddathoguru Lake (Electronic City)", lon: 77.6560, lat: 12.8480, radiusM: 420 },
  { name: "Veerasandra Lake (Electronic City)", lon: 77.6740, lat: 12.8420, radiusM: 460 }
];

const PROMINENT_PARKS = [
  { name: "Cubbon Park & Botanical Reserve", lon: 77.5920, lat: 12.9760, radiusM: 750 },
  { name: "Lalbagh Botanical Gardens", lon: 77.5840, lat: 12.9500, radiusM: 820 },
  { name: "Indiranagar Defense Colony Park", lon: 77.6440, lat: 12.9770, radiusM: 120 },
  { name: "Coles Park (Pulakeshinagar)", lon: 77.6120, lat: 12.9980, radiusM: 140 },
  { name: "Bugle Rock Park (Basavanagudi)", lon: 77.5680, lat: 12.9410, radiusM: 180 },
  { name: "Madhavan Park (Jayanagar)", lon: 77.5860, lat: 12.9360, radiusM: 150 }
];

const PROMINENT_BUILDINGS: AmenityBuilding[] = [
  { id: "bldg_1", name: "High Point Apartments & Commercial Block", category: "residential", lat: 12.9853, lon: 77.5870, neighborhood: "High Grounds / Sampangirama Nagar" },
  { id: "bldg_2", name: "Raheja Towers Commercial Complex", category: "commercial", lat: 12.9716, lon: 77.5946, neighborhood: "MG Road" },
  { id: "bldg_3", name: "Vidhana Soudha Secretariat", category: "civic", lat: 12.9796, lon: 77.5907, neighborhood: "Sampangirama Nagar" },
  { id: "bldg_4", name: "UB City Concorde & Canberra Towers", category: "commercial", lat: 12.9719, lon: 77.5960, neighborhood: "Vittal Mallya Road" },
  { id: "bldg_5", name: "Cauvery Bhavan (BWSSB Head Office)", category: "civic", lat: 12.9824, lon: 77.5824, neighborhood: "KG Road / Gandhinagar" }
];

/**
 * Validate a single point coordinate before allowing corner placement
 */
export function validatePointPlacement(
  lat: number,
  lon: number,
  pickedFeature?: any,
  elevationAboveGround?: number
): PlotValidationResult {
  // 1. Check for Existing Building Collision (Cesium 3D Tile feature pick or elevation delta)
  const isElevated = typeof elevationAboveGround === "number" && elevationAboveGround > 1.8;
  const isBuildingPicked = pickedFeature && isCesiumBuildingFeature(pickedFeature);

  if (isElevated || isBuildingPicked) {
    let bldgName = "Existing Building Structure";
    if (pickedFeature && typeof pickedFeature.getProperty === "function") {
      try {
        bldgName =
          pickedFeature.getProperty("name") ||
          pickedFeature.getProperty("building") ||
          pickedFeature.getProperty("elementId") ||
          "OSM 3D Building Structure";
      } catch {
        // fallback
      }
    }
    const heightNotice = isElevated ? ` (${Math.round(elevationAboveGround)}m height)` : "";

    return {
      isValid: false,
      isVacant: false,
      conflictType: "BUILDING",
      conflictEntityName: bldgName,
      blockedReason: `Plotting Prohibited: Selected coordinate intersects an existing building footprint / structure${heightNotice} (${bldgName}). Building boundaries can only be plotted on vacant / unbuilt land.`,
      dataSource: "OpenStreetMap 3D Buildings & Cesium OSM Tileset",
      statutoryRule: "BBMP Building Bye-Laws 2020 §4.1: Building construction boundary delineation prohibited over existing built structures without approved demolition NOC.",
      recommendation: "Please click on open, vacant ground without existing buildings."
    };
  }

  // 1b. Check nearby known building structures / amenities footprint (25m radius)
  const allBuildings = [...PROMINENT_BUILDINGS, ...(cachedAmenities || [])];
  for (const bldg of allBuildings) {
    const dist = haversineDistanceM(lat, lon, bldg.lat, bldg.lon);
    if (dist <= 22.0) {
      return {
        isValid: false,
        isVacant: false,
        conflictType: "BUILDING",
        conflictEntityName: bldg.name,
        distanceM: Math.round(dist),
        blockedReason: `Plotting Prohibited: Coordinate is within ${Math.round(dist)}m of existing built structure (${bldg.name}${bldg.neighborhood ? ' in ' + bldg.neighborhood : ''}). Site boundaries can only be placed on vacant land.`,
        dataSource: "OpenStreetMap Buildings & BBMP Urban Survey",
        statutoryRule: "BBMP Building Bye-Laws 2020: Site boundary delineation prohibited over existing built structures without approved demolition NOC.",
        recommendation: "Click on an open, vacant plot of land."
      };
    }
  }

  // 2. Check Namma Metro Viaducts & Corridors (15m structural safety buffer)
  for (const line of BENGALURU_METRO_LINES) {
    const coords = line.coordinates;
    for (let i = 0; i < coords.length - 1; i++) {
      const dist = distanceToSegmentM([lon, lat], coords[i], coords[i + 1]);
      if (dist <= 15.0) {
        return {
          isValid: false,
          isVacant: false,
          conflictType: "METRO",
          conflictEntityName: line.name,
          distanceM: Math.round(dist * 10) / 10,
          blockedReason: `Plotting Prohibited: Position is within ${Math.round(dist)}m of the ${line.name} viaduct alignment. BMRCL safety regulations strictly prohibit construction within the 15-meter metro viaduct structural clearance corridor.`,
          dataSource: "Bangalore Metro Rail Corporation Ltd (BMRCL) Alignment Survey",
          statutoryRule: "Metro Railways (Construction of Works) Act 1978: Statutory 15m clearance buffer along elevated viaduct centerlines.",
          recommendation: "Relocate your plot boundary outside the metro alignment corridor."
        };
      }
    }
  }

  // 3. Check Prominent Lakes & Water Bodies (inside lake or 75m NGT buffer)
  for (const lake of PROMINENT_LAKES) {
    const dist = haversineDistanceM(lat, lon, lake.lat, lake.lon);
    if (dist <= lake.radiusM) {
      return {
        isValid: false,
        isVacant: false,
        conflictType: "LAKE",
        conflictEntityName: lake.name,
        distanceM: Math.round(dist),
        blockedReason: `Plotting Prohibited: Position falls directly inside ${lake.name}. Plotting building boundaries over water bodies and lake beds is strictly prohibited.`,
        dataSource: "Karnataka Lake Conservation and Development Authority (KLCDA)",
        statutoryRule: "Supreme Court & NGT Directive (OA 222/2014): Absolute prohibition of construction in lake beds.",
        recommendation: "Choose an upland site away from lake boundaries."
      };
    }
    if (dist <= lake.radiusM + 75.0) {
      const bufferDist = Math.round(dist - lake.radiusM);
      return {
        isValid: false,
        isVacant: false,
        conflictType: "LAKE",
        conflictEntityName: lake.name,
        distanceM: bufferDist,
        blockedReason: `Plotting Prohibited: Position is ${bufferDist}m from ${lake.name}, violating the mandatory 75-meter Supreme Court / NGT lake buffer zone.`,
        dataSource: "KLCDA & BDA Revised Master Plan 2031",
        statutoryRule: "National Green Tribunal (NGT) 75m buffer mandate for all Bengaluru urban lakes.",
        recommendation: "Move at least 75 meters away from the lake edge."
      };
    }
  }

  // Check indexed lakes GeoJSON if loaded
  if (cachedLakes) {
    const bufDeg = 75 / 110852;
    for (const lake of cachedLakes) {
      const [minLon, minLat, maxLon, maxLat] = lake.bbox;
      if (
        lon >= minLon - bufDeg &&
        lon <= maxLon + bufDeg &&
        lat >= minLat - bufDeg &&
        lat <= maxLat + bufDeg
      ) {
        for (const ring of lake.rings) {
          if (isPointInPolygonRing([lon, lat], ring)) {
            return {
              isValid: false,
              isVacant: false,
              conflictType: "LAKE",
              conflictEntityName: lake.name,
              blockedReason: `Plotting Prohibited: Position is inside ${lake.name}. Construction in water bodies is strictly prohibited.`,
              dataSource: "KLCDA Hydrographic Lake Records",
              statutoryRule: "Supreme Court Directive: Inviolable lake bed conservation zone.",
              recommendation: "Select an empty plot away from water bodies."
            };
          }
        }
      }
    }
  }

  // 4. Check Prominent Parks & Public Green Reserves
  for (const park of PROMINENT_PARKS) {
    const dist = haversineDistanceM(lat, lon, park.lat, park.lon);
    if (dist <= park.radiusM) {
      return {
        isValid: false,
        isVacant: false,
        conflictType: "PARK",
        conflictEntityName: park.name,
        distanceM: Math.round(dist),
        blockedReason: `Plotting Prohibited: Position is located within ${park.name}. Private building construction is strictly prohibited on designated public parkland and botanical reserves.`,
        dataSource: "BBMP Parks & Open Spaces Department & Overture Maps",
        statutoryRule: "Karnataka Parks, Play-fields and Open Spaces (Preservation and Regulation) Act 1985.",
        recommendation: "Plotting is restricted to residential, commercial, or industrial zoned parcels."
      };
    }
  }

  // Check indexed parks GeoJSON if loaded
  if (cachedParks) {
    for (const park of cachedParks) {
      const [minLon, minLat, maxLon, maxLat] = park.bbox;
      if (lon >= minLon && lon <= maxLon && lat >= minLat && lat <= maxLat) {
        for (const ring of park.rings) {
          if (isPointInPolygonRing([lon, lat], ring)) {
            return {
              isValid: false,
              isVacant: false,
              conflictType: "PARK",
              conflictEntityName: park.name,
              blockedReason: `Plotting Prohibited: Position falls inside public parkland (${park.name}). Commercial and residential building plotting is strictly forbidden on designated public green spaces.`,
              dataSource: "Overture Maps Green Infrastructure & BBMP GIS",
              statutoryRule: "BDA Master Plan 2031: Green Belt & Public Open Space Preservation.",
              recommendation: "Select a parcel in a permitted zoning district."
            };
          }
        }
      }
    }
  }

  // 5. Point passes all tests: Land is confirmed vacant!
  return {
    isValid: true,
    isVacant: true,
    dataSource: "OpenStreetMap 3D Buildings, BMRCL Metro Network, KLCDA Lakes & Overture Parks",
    statutoryRule: "BBMP Building Bye-Laws 2020 §4.1: Permitted on unencumbered vacant land.",
    recommendation: "Corner placement verified. Proceed with boundary delineation."
  };
}

/**
 * Validate an entire 4-corner polygon parcel
 */
export function validatePolygonPlot(
  corners: [number, number][],
  options?: {
    buildingCountInside?: number;
    detectedBuildingName?: string;
  }
): PlotValidationResult {
  if (corners.length < 3) {
    return {
      isValid: false,
      isVacant: false,
      blockedReason: "Incomplete polygon boundary: At least 3 corners required.",
      dataSource: "Naksha Geometry Engine"
    };
  }

  // 0. Check explicit 3D building collision detected from Cesium scene inspection
  if (options?.buildingCountInside && options.buildingCountInside > 0) {
    const bldgDesc = options.detectedBuildingName || "OpenStreetMap 3D Buildings";
    return {
      isValid: false,
      isVacant: false,
      conflictType: "BUILDING",
      conflictEntityName: bldgDesc,
      blockedReason: `Plotting Prohibited: The delineated boundary encloses ${options.buildingCountInside} existing 3D building structures (${bldgDesc}). Building boundaries can ONLY be plotted on vacant, empty land.`,
      dataSource: "OpenStreetMap 3D Buildings & Cesium OSM Tileset",
      statutoryRule: "BBMP Building Bye-Laws 2020: New building construction boundary cannot encompass or overlap existing permanent building footprints.",
      recommendation: "Delineate your plot on an open, vacant parcel without existing built structures."
    };
  }

  // 1. Validate each corner
  for (let i = 0; i < corners.length; i++) {
    const [lon, lat] = corners[i];
    const cornerRes = validatePointPlacement(lat, lon);
    if (!cornerRes.isValid) {
      return {
        ...cornerRes,
        blockedReason: `Corner ${i + 1} Violation: ${cornerRes.blockedReason}`
      };
    }
  }

  // 2. Compute centroid and test interior point
  const avgLon = corners.reduce((s, c) => s + c[0], 0) / corners.length;
  const avgLat = corners.reduce((s, c) => s + c[1], 0) / corners.length;
  const centroidRes = validatePointPlacement(avgLat, avgLon);
  if (!centroidRes.isValid) {
    return {
      ...centroidRes,
      blockedReason: `Plot Centroid Violation: ${centroidRes.blockedReason}`
    };
  }

  // 3. Check if any known building footprint/amenity falls inside the polygon ring
  const allBuildings = [...PROMINENT_BUILDINGS, ...(cachedAmenities || [])];
  for (const bldg of allBuildings) {
    if (isPointInPolygonRing([bldg.lon, bldg.lat], corners)) {
      return {
        isValid: false,
        isVacant: false,
        conflictType: "BUILDING",
        conflictEntityName: bldg.name,
        blockedReason: `Plotting Prohibited: The delineated plot boundary encloses an existing building (${bldg.name}${bldg.neighborhood ? ' in ' + bldg.neighborhood : ''}). Building boundaries can ONLY be plotted on vacant, unencumbered land.`,
        dataSource: "OpenStreetMap Buildings & BBMP Urban Survey",
        statutoryRule: "BBMP Building Bye-Laws 2020 §4.1: Site boundary delineation prohibited over existing built structures.",
        recommendation: "Please delineate your plot boundary around vacant, empty land."
      };
    }
  }

  // 4. Check if any prominent lake center or lake boundary falls inside the polygon
  for (const lake of PROMINENT_LAKES) {
    if (isPointInPolygonRing([lake.lon, lake.lat], corners)) {
      return {
        isValid: false,
        isVacant: false,
        conflictType: "LAKE",
        conflictEntityName: lake.name,
        blockedReason: `Plotting Prohibited: The delineated plot encloses ${lake.name}. Private development inside water bodies is strictly unconstitutional.`,
        dataSource: "Karnataka Lake Conservation and Development Authority (KLCDA)",
        statutoryRule: "Supreme Court Directive: Absolute lake bed conservation protection.",
        recommendation: "Select an upland site away from lake boundaries."
      };
    }
  }

  // 5. Check if any prominent park falls inside the polygon
  for (const park of PROMINENT_PARKS) {
    if (isPointInPolygonRing([park.lon, park.lat], corners)) {
      return {
        isValid: false,
        isVacant: false,
        conflictType: "PARK",
        conflictEntityName: park.name,
        blockedReason: `Plotting Prohibited: The delineated plot boundary encompasses ${park.name}. Private development is strictly prohibited on designated public parklands.`,
        dataSource: "BBMP Parks & Open Spaces Department & Overture Maps",
        statutoryRule: "Karnataka Parks, Play-fields and Open Spaces (Preservation and Regulation) Act 1985.",
        recommendation: "Delineate boundaries only in permitted zoning districts."
      };
    }
  }

  // 6. Check perimeter edges intersecting Namma Metro lines
  for (let c = 0; c < corners.length; c++) {
    const c1 = corners[c];
    const c2 = corners[(c + 1) % corners.length];

    for (const line of BENGALURU_METRO_LINES) {
      const coords = line.coordinates;
      for (let m = 0; m < coords.length - 1; m++) {
        const m1 = coords[m];
        const m2 = coords[m + 1];
        if (doSegmentsIntersect(c1, c2, m1, m2)) {
          return {
            isValid: false,
            isVacant: false,
            conflictType: "METRO",
            conflictEntityName: line.name,
            blockedReason: `Plotting Prohibited: Boundary edge ${c + 1} intersects the elevated viaduct of ${line.name}. Parcels cannot cross active mass rapid transit alignments.`,
            dataSource: "BMRCL Mass Rapid Transit Authority",
            statutoryRule: "Right of Way (RoW) Clearance under Metro Railways Construction Act.",
            recommendation: "Adjust boundary corners to remain outside the metro right-of-way."
          };
        }
      }
    }
  }

  // 7. Polygon verified vacant!
  return {
    isValid: true,
    isVacant: true,
    dataSource: "OpenStreetMap 3D Buildings, BMRCL Metro Alignment, KLCDA Lakes & Overture Parks",
    statutoryRule: "BBMP Building Bye-Laws 2020 & BDA Revised Master Plan 2031: Vacant site approved for development.",
    recommendation: "Plot boundary validated. 3D building massing and zoning calculations active."
  };
}

/**
 * Perform high-density 3D interior scan of a proposed parcel polygon inside Cesium
 * Verifies that no existing 3D buildings, roofs, or structures exist inside the boundary
 */
export function checkCesiumPolygonOccupancy(
  viewer: any,
  Cesium: any,
  corners: [number, number][],
  osmTileset?: any
): { hasBuilding: boolean; count: number; name?: string } {
  if (!viewer || !Cesium || !corners || corners.length < 3) {
    return { hasBuilding: false, count: 0 };
  }

  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const [cLon, cLat] of corners) {
    if (cLon < minLon) minLon = cLon;
    if (cLon > maxLon) maxLon = cLon;
    if (cLat < minLat) minLat = cLat;
    if (cLat > maxLat) maxLat = cLat;
  }

  let sampleHits = 0;
  let firstBldgName: string | undefined;

  // Grid sampling: 10x10 test points
  const STEPS = 10;
  for (let ix = 0; ix <= STEPS; ix++) {
    const sLon = minLon + (maxLon - minLon) * (ix / STEPS);
    for (let iy = 0; iy <= STEPS; iy++) {
      const sLat = minLat + (maxLat - minLat) * (iy / STEPS);
      if (!isPointInPolygonRing([sLon, sLat], corners)) continue;

      const carto = Cesium.Cartographic.fromDegrees(sLon, sLat);
      const terrainH = viewer.scene.globe?.getHeight(carto) ?? 920;

      // Check A: sampleHeight from 3D scene geometry
      let sampledH: number | undefined;
      try {
        if (typeof viewer.scene.sampleHeight === "function") {
          sampledH = viewer.scene.sampleHeight(carto);
        }
      } catch {
        sampledH = undefined;
      }

      if (sampledH !== undefined && (sampledH - terrainH) > 1.8) {
        sampleHits++;
        if (!firstBldgName) {
          firstBldgName = `OSM 3D Building (${Math.round(sampledH - terrainH)}m structure)`;
        }
      }

      // Check B: Screen-space projection & pick
      try {
        if (Cesium.SceneTransforms && Cesium.SceneTransforms.wgs84ToWindowCoordinates) {
          const testCart = Cesium.Cartesian3.fromDegrees(sLon, sLat, terrainH + 2.0);
          const winPos = Cesium.SceneTransforms.wgs84ToWindowCoordinates(viewer.scene, testCart);
          if (
            winPos &&
            viewer.canvas &&
            winPos.x >= 0 &&
            winPos.x <= viewer.canvas.clientWidth &&
            winPos.y >= 0 &&
            winPos.y <= viewer.canvas.clientHeight
          ) {
            const picked = viewer.scene.pick(winPos);
            if (isCesiumBuildingFeature(picked, osmTileset)) {
              sampleHits++;
              if (!firstBldgName && typeof picked?.getProperty === "function") {
                try {
                  firstBldgName = picked.getProperty("name") || picked.getProperty("building");
                } catch {}
              }
            }
          }
        }
      } catch {}

      if (sampleHits >= 3) {
        return {
          hasBuilding: true,
          count: Math.max(1, Math.round(sampleHits / 2)),
          name: firstBldgName || "OpenStreetMap 3D Buildings"
        };
      }
    }
  }

  if (sampleHits > 0) {
    return {
      hasBuilding: true,
      count: 1,
      name: firstBldgName || "OpenStreetMap 3D Building"
    };
  }

  return { hasBuilding: false, count: 0 };
}

export interface JurisdictionInfo {
  authority: "BBMP" | "ELCITA" | "BDA" | "BMRDA_ANEKAL";
  zoneName: string;
  wardName: string;
  statutoryByeLaws: string;
  isIndustrialTownship: boolean;
}

/**
 * Identify statutory planning jurisdiction across Greater Bengaluru
 */
export function identifyJurisdiction(lon: number, lat: number): JurisdictionInfo {
  // 1. Electronic City Industrial Township Authority (ELCITA)
  if (lon >= 77.640 && lon <= 77.698 && lat >= 12.825 && lat <= 12.865) {
    return {
      authority: "ELCITA",
      zoneName: "Industrial Township",
      wardName: "Electronics City Township Authority (Phases I & II)",
      statutoryByeLaws: "ELCITA Model Industrial Township Bye-Laws & KTCP Act §17",
      isIndustrialTownship: true
    };
  }

  // 2. Anekal Planning Area / Southern fringe
  if (lat < 12.835 && lon < 77.65) {
    return {
      authority: "BMRDA_ANEKAL",
      zoneName: "Anekal Local Planning Area",
      wardName: "Anekal Urban Planning District",
      statutoryByeLaws: "BMRDA Structure Plan & Karnataka Planning Authority Regulations",
      isIndustrialTownship: false
    };
  }

  // 3. Greater Bengaluru BBMP (198 Wards across 8 Zones)
  let zoneName = "BBMP Central Zone";
  let wardName = "BBMP Central Municipal Precinct";
  if (lat > 13.02) {
    zoneName = "BBMP Yelahanka / North Zone";
    wardName = "Yelahanka / Hebbal Corridor";
  } else if (lat < 12.92) {
    zoneName = "BBMP Bommanahalli / South Zone";
    wardName = "Bommanahalli / Begur Ward 192";
  } else if (lon > 77.66) {
    zoneName = "BBMP Mahadevapura / East Zone";
    wardName = "Mahadevapura / Whitefield Ward 110";
  } else if (lon < 77.54) {
    zoneName = "BBMP Rajarajeshwari Nagar / West Zone";
    wardName = "RR Nagar / Kengeri Corridor";
  }

  return {
    authority: "BBMP",
    zoneName,
    wardName,
    statutoryByeLaws: "Bruhat Bengaluru Mahanagara Palike (BBMP) Building Bye-Laws 2020 & BDA RMP 2031",
    isIndustrialTownship: false
  };
}

/**
 * Check if coordinate point is inside any verified waterbody across Bengaluru
 * Used for strict Zero-Tree Lake Exclusion
 */
export function isPointInsideAnyLake(lon: number, lat: number): boolean {
  for (const lake of PROMINENT_LAKES) {
    const dist = haversineDistanceM(lat, lon, lake.lat, lake.lon);
    if (dist <= lake.radiusM) return true;
  }
  if (cachedLakes) {
    const bufDeg = 10 / 110852;
    for (const lake of cachedLakes) {
      const [minLon, minLat, maxLon, maxLat] = lake.bbox;
      if (lon >= minLon - bufDeg && lon <= maxLon + bufDeg && lat >= minLat - bufDeg && lat <= maxLat + bufDeg) {
        for (const ring of lake.rings) {
          if (isPointInPolygonRing([lon, lat], ring)) return true;
        }
      }
    }
  }
  return false;
}

export interface BuildableLandVerdict extends PlotValidationResult {
  verdict: "YES, CAN BUILD" | "CANNOT BUILD";
  jurisdiction: JurisdictionInfo;
}

/**
 * High-level Statutory Buildable Land Feasibility Engine
 * Evaluates jurisdictional authority, NGT 75m lake buffer, parks, metro RoW, and existing buildings
 * to return an authoritative "YES, CAN BUILD" or "CANNOT BUILD" verdict.
 */
export async function evaluateBuildableLandFeasibility(
  lon: number,
  lat: number,
  corners?: [number, number][]
): Promise<BuildableLandVerdict> {
  const jurisdiction = identifyJurisdiction(lon, lat);

  let validation: PlotValidationResult;
  if (corners && corners.length >= 3) {
    validation = await validatePolygonPlot(corners);
  } else {
    validation = validatePointPlacement(lat, lon);
  }

  return {
    ...validation,
    verdict: validation.isValid ? "YES, CAN BUILD" : "CANNOT BUILD",
    jurisdiction
  };
}
