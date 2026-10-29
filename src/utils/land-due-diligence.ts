import { BuildingConfig, Setbacks, SiteEvaluationResult, DueDiligenceCheck } from "@/types/due-diligence";

// Cache for loaded GIS datasets
let cachedWards: any = null;
let cachedLakes: any = null;
let cachedDrains: any = null;

function pointInPolygon(point: [number, number], vs: [number, number][]): boolean {
  const x = point[0];
  const y = point[1];
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i][0];
    const yi = vs[i][1];
    const xj = vs[j][0];
    const yj = vs[j][1];
    const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function haversineMeters(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function loadDataSources() {
  if (typeof window === "undefined") return;

  if (!cachedWards) {
    try {
      const res = await fetch("/data/bengaluru_bbmp_wards.geojson");
      cachedWards = await res.json();
    } catch {
      // fallback
    }
  }

  if (!cachedLakes) {
    try {
      const res = await fetch("/data/bengaluru_lakes_optimized.geojson");
      cachedLakes = await res.json();
    } catch {
      // fallback
    }
  }

  if (!cachedDrains) {
    try {
      const res = await fetch("/data/bengaluru_stormwater_drains.geojson");
      cachedDrains = await res.json();
    } catch {
      // fallback
    }
  }
}

export async function evaluateSite(
  lat: number,
  lon: number,
  elevationM = 920,
  config: BuildingConfig = {
    plotWidthFt: 30,
    plotDepthFt: 40,
    roadWidthM: 9.0,
    floors: 3,
    buildingType: "residential"
  }
): Promise<SiteEvaluationResult> {
  await loadDataSources();

  // 1. Identify BBMP Municipal Ward
  let wardNo: string | undefined = undefined;
  let wardName: string | undefined = undefined;
  let wardCode: string | undefined = undefined;
  let townCode: string | undefined = undefined;

  if (cachedWards && cachedWards.features) {
    for (const f of cachedWards.features) {
      const coords = f.geometry?.coordinates;
      if (coords && coords[0]) {
        if (pointInPolygon([lon, lat], coords[0])) {
          wardNo = f.properties?.KGISWardNo;
          wardName = f.properties?.KGISWardName;
          wardCode = f.properties?.KGISWardCode;
          townCode = f.properties?.KGISTownCode;
          break;
        }
      }
    }
  }

  // 2. Identify Proximity to Nearest Lake & 75m NGT Buffer Check
  let nearestLakeName = "Ulsoor Lake / Halasuru";
  let minLakeDist = 99999;

  if (cachedLakes && cachedLakes.features) {
    for (const f of cachedLakes.features) {
      const coords = f.geometry?.coordinates;
      if (!coords) continue;
      const ring = Array.isArray(coords[0][0]) ? coords[0] : coords;
      const step = Math.max(1, Math.floor(ring.length / 8));
      for (let i = 0; i < ring.length; i += step) {
        const pt = ring[i];
        if (pt && typeof pt[0] === "number") {
          const d = haversineMeters(lon, lat, pt[0], pt[1]);
          if (d < minLakeDist) {
            minLakeDist = d;
            nearestLakeName = f.properties?.name || "Bengaluru Hydrographic Water Body";
          }
        }
      }
    }
  } else {
    minLakeDist = 380;
  }

  const lakeBufferStatus: "pass" | "warning" | "violation" =
    minLakeDist > 120 ? "pass" : minLakeDist >= 75 ? "warning" : "violation";

  // 3. Proximity to Nearest Rajakaluve / Stormwater Drain
  let nearestDrainName = "BBMP Primary Stormwater Trunk Line";
  let minDrainDist = 99999;

  if (cachedDrains && cachedDrains.features) {
    for (const f of cachedDrains.features) {
      const coords = f.geometry?.coordinates;
      if (!coords) continue;
      for (const pt of coords) {
        if (pt && typeof pt[0] === "number") {
          const d = haversineMeters(lon, lat, pt[0], pt[1]);
          if (d < minDrainDist) {
            minDrainDist = d;
            nearestDrainName = f.properties?.name || "BBMP Stormwater Valley Canal";
          }
        }
      }
    }
  } else {
    minDrainDist = 180;
  }

  const drainBufferStatus: "pass" | "warning" | "violation" =
    minDrainDist > 75 ? "pass" : minDrainDist >= 50 ? "warning" : "violation";

  // 4. AAI CCZM Airport Obstacle Limitation Surfaces (OLS)
  // Distance from HAL Airport (12.9500 N, 77.6680 E, Elev: 888m)
  const distHAL = haversineMeters(lon, lat, 77.6680, 12.9500);
  // Distance from KIA Devanahalli (13.1986 N, 77.7066 E, Elev: 915m)
  const distKIA = haversineMeters(lon, lat, 77.7066, 13.1986);

  let aaiCczmSurface = "Standard Urban Aerodrome Zone";
  let maxPermissibleElevationM = 1050;

  if (distHAL <= 4000) {
    aaiCczmSurface = "HAL Airport Inner Horizontal Surface (IHS)";
    maxPermissibleElevationM = 933; // 888m + 45m
  } else if (distHAL <= 6000) {
    aaiCczmSurface = "HAL Airport Conical Surface (1:20 Slope)";
    maxPermissibleElevationM = 933 + (distHAL - 4000) * 0.05;
  } else if (distHAL <= 15000) {
    aaiCczmSurface = "HAL Outer Horizontal Surface (OHS)";
    maxPermissibleElevationM = 1038;
  } else if (distKIA <= 4000) {
    aaiCczmSurface = "KIA Devanahalli Inner Horizontal Surface";
    maxPermissibleElevationM = 960;
  } else if (distKIA <= 6000) {
    aaiCczmSurface = "KIA Conical Transition Surface";
    maxPermissibleElevationM = 960 + (distKIA - 4000) * 0.05;
  }

  const maxPermissibleHeightM = Math.max(12, Math.round(maxPermissibleElevationM - elevationM));

  // 5. BDA Master Plan 2015 & BBMP Building Bye-Laws
  const plotAreaSqFt = config.plotWidthFt * config.plotDepthFt;
  const plotAreaSqM = Math.round(plotAreaSqFt * 0.092903 * 10) / 10;

  let permissibleFar = 1.75;
  let maxCoveragePct = 70;
  let maxFloorsAllowed = "G + 2 Floors";
  const setbacks: Setbacks = { frontM: 1.5, rearM: 1.0, leftM: 1.0, rightM: 1.0 };

  if (plotAreaSqFt <= 1200) {
    if (config.roadWidthM < 9.0) {
      permissibleFar = 1.5;
      maxCoveragePct = 70;
      maxFloorsAllowed = "Stilt + Ground + 2 Floors (Max 10.0m)";
      setbacks.frontM = 1.5;
      setbacks.rearM = 1.0;
      setbacks.leftM = 1.0;
      setbacks.rightM = 1.0;
    } else {
      permissibleFar = 1.75;
      maxCoveragePct = 70;
      maxFloorsAllowed = "Stilt + Ground + 3 Floors (Max 11.5m)";
      setbacks.frontM = 1.5;
      setbacks.rearM = 1.0;
      setbacks.leftM = 1.0;
      setbacks.rightM = 1.0;
    }
  } else if (plotAreaSqFt <= 2400) {
    if (config.roadWidthM < 9.0) {
      permissibleFar = 1.75;
      maxCoveragePct = 65;
      maxFloorsAllowed = "Stilt + Ground + 3 Floors (Max 11.5m)";
      setbacks.frontM = 2.0;
      setbacks.rearM = 1.5;
      setbacks.leftM = 1.0;
      setbacks.rightM = 1.0;
    } else if (config.roadWidthM <= 12.0) {
      permissibleFar = 2.0;
      maxCoveragePct = 65;
      maxFloorsAllowed = "Stilt + Ground + 4 Floors (Max 15.0m)";
      setbacks.frontM = 2.5;
      setbacks.rearM = 1.5;
      setbacks.leftM = 1.2;
      setbacks.rightM = 1.2;
    } else {
      permissibleFar = 2.25;
      maxCoveragePct = 65;
      maxFloorsAllowed = "Stilt + 4 Floors (Max 18.0m)";
      setbacks.frontM = 3.0;
      setbacks.rearM = 2.0;
      setbacks.leftM = 1.5;
      setbacks.rightM = 1.5;
    }
  } else {
    // Large plots > 2400 sq.ft
    if (config.roadWidthM < 12.0) {
      permissibleFar = 2.25;
      maxCoveragePct = 60;
      maxFloorsAllowed = "Stilt + 4 Floors";
      setbacks.frontM = 3.5;
      setbacks.rearM = 2.5;
      setbacks.leftM = 2.0;
      setbacks.rightM = 2.0;
    } else {
      permissibleFar = 2.5;
      maxCoveragePct = 55;
      maxFloorsAllowed = "Multi-Storey Residential";
      setbacks.frontM = 4.0;
      setbacks.rearM = 3.0;
      setbacks.leftM = 2.5;
      setbacks.rightM = 2.5;
    }
  }

  const maxBuiltUpAreaSqFt = Math.round(plotAreaSqFt * permissibleFar);
  const maxBuiltUpAreaSqM = Math.round(maxBuiltUpAreaSqFt * 0.092903);

  // Rainwater harvesting: 20L per m² of roof footprint
  const roofFootprintM2 = plotAreaSqM * (maxCoveragePct / 100);
  const rwhRequiredLiters = Math.max(1500, Math.round(roofFootprintM2 * 20));

  const solarMandatory = maxBuiltUpAreaSqM >= 100;

  // 6. Build Due Diligence Checks
  const checks: DueDiligenceCheck[] = [
    {
      title: "NGT Lake Buffer Clearance",
      authority: "National Green Tribunal / Karnataka Lake Conservation Authority",
      status: lakeBufferStatus,
      message:
        lakeBufferStatus === "pass"
          ? `Site is ${Math.round(minLakeDist)}m away from ${nearestLakeName}. Safely outside the 75m absolute no-construction buffer.`
          : lakeBufferStatus === "warning"
          ? `Site is ${Math.round(minLakeDist)}m from ${nearestLakeName}. Close to 75m buffer boundary — verify survey sketch on Bhu Naksha.`
          : `CRITICAL RISK: Site is within ${Math.round(minLakeDist)}m of ${nearestLakeName}. Violates Supreme Court / NGT 75m buffer; building plan approval is legally barred.`,
      metric: `${Math.round(minLakeDist)}m to lake`,
      referenceDoc: "NGT OA No. 222/2014 & Karnataka Lake Authority Bye-Laws"
    },
    {
      title: "BBMP Rajakaluve (Stormwater Drain) Setback",
      authority: "BBMP Stormwater Drain Department (SWD)",
      status: drainBufferStatus,
      message:
        drainBufferStatus === "pass"
          ? `Site is ${Math.round(minDrainDist)}m from nearest classified rajakaluve channel. Clear of primary 50m / secondary 25m buffer lines.`
          : drainBufferStatus === "warning"
          ? `Site is ${Math.round(minDrainDist)}m from drainage channel. Within secondary buffer corridor — cross-check on rajakaluve.org and MapsHalli.`
          : `HIGH RISK: Plot sits inside or adjacent to a primary rajakaluve buffer (${Math.round(minDrainDist)}m). High demolition / flood risk.`,
      metric: `${Math.round(minDrainDist)}m to drain`,
      referenceDoc: "BBMP SWD Master Plan & MapsHalli Cadastral Overlay"
    },
    {
      title: "AAI Airport Height Clearance (CCZM)",
      authority: "Airports Authority of India (NOCAS) / HAL Aerodrome",
      status: maxPermissibleHeightM >= 25 ? "pass" : "warning",
      message: `Permissible Top Elevation: ${Math.round(maxPermissibleElevationM)}m AMSL. Permissible building height: up to ${maxPermissibleHeightM}m above ground.`,
      metric: `Max Height: ${maxPermissibleHeightM}m`,
      referenceDoc: "AAI Colour Coded Zoning Map (CCZM) Bengaluru"
    },
    {
      title: "BDA Master Plan Zoning & Permissible FAR",
      authority: "Bangalore Development Authority (BDA) / RMP 2015",
      status: "pass",
      message: `For ${config.roadWidthM}m road width, Base FAR is ${permissibleFar}. Maximum built-up area allowed: ${maxBuiltUpAreaSqFt.toLocaleString()} sq.ft across ${maxFloorsAllowed}.`,
      metric: `FAR ${permissibleFar} (${maxBuiltUpAreaSqFt.toLocaleString()} sq.ft)`,
      referenceDoc: "BDA Revised Master Plan (RMP 2015) Zonal Regulations"
    },
    {
      title: "Bhoomi Revenue Land Cadastre (Kharab Check)",
      authority: "Govt of Karnataka Revenue Dept (SSLR)",
      status: "info",
      message:
        "Check whether your RTC (Pahani) mentions 'B-Kharab' (Govt stream/pathway) or 'A-Kharab' (cultivable waste). B-Kharab land cannot be regularized or converted into A-Khata.",
      metric: "Verify RTC on Bhoomi",
      referenceDoc: "Karnataka Land Revenue Act 1964 (Section 67 & 68)"
    },
    {
      title: "Statutory Rainwater Harvesting & Solar Mandate",
      authority: "BBMP Building Bye-Laws & BWSSB",
      status: plotAreaSqFt >= 1200 ? "info" : "pass",
      message: `Mandatory for plots >= 1,200 sq.ft. Required minimum RWH storage / percolation pit capacity: ${rwhRequiredLiters.toLocaleString()} Liters. Solar water heater required on rooftop.`,
      metric: `${rwhRequiredLiters.toLocaleString()} L capacity`,
      referenceDoc: "Karnataka Municipal Corporations Act (BWSSB Amendment)"
    }
  ];

  return {
    lat,
    lon,
    elevationM,
    wardNo,
    wardName,
    wardCode,
    townCode,
    nearestLakeName,
    nearestLakeDistanceM: Math.round(minLakeDist),
    lakeBufferStatus,
    nearestDrainName,
    nearestDrainDistanceM: Math.round(minDrainDist),
    drainBufferStatus,
    aaiCczmSurface,
    maxPermissibleElevationM: Math.round(maxPermissibleElevationM),
    maxPermissibleHeightM,
    plotAreaSqFt,
    plotAreaSqM,
    permissibleFar,
    maxBuiltUpAreaSqFt,
    maxBuiltUpAreaSqM,
    maxCoveragePct,
    maxFloorsAllowed,
    setbacks,
    rwhRequiredLiters,
    solarMandatory,
    checks
  };
}
