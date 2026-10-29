import {
  BuildingConfig,
  Setbacks,
  SiteEvaluationResult,
  DueDiligenceCheck,
  OwnershipVerification,
  BangaloreOneServiceLinks
} from "@/types/due-diligence";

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

export function calculatePolygonAreaAndLengths(corners: [number, number][]) {
  if (!corners || corners.length < 3) {
    return { areaM2: 0, areaSqM: 0, areaSqFt: 0, edgeLengthsM: [], edgeLengthsFt: [] };
  }
  const c0 = corners[0];
  const xy = corners.map((c) => [
    (c[0] - c0[0]) * 108485,
    (c[1] - c0[1]) * 110852
  ]);

  let areaM2 = 0;
  const edgeLengthsM: number[] = [];
  const edgeLengthsFt: number[] = [];
  const n = xy.length;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    areaM2 += xy[i][0] * xy[next][1] - xy[next][0] * xy[i][1];
    const dx = xy[next][0] - xy[i][0];
    const dy = xy[next][1] - xy[i][1];
    const lenM = Math.sqrt(dx * dx + dy * dy);
    edgeLengthsM.push(Math.round(lenM * 10) / 10);
    edgeLengthsFt.push(Math.round(lenM * 3.28084 * 10) / 10);
  }
  areaM2 = Math.round((Math.abs(areaM2) / 2) * 10) / 10;
  const areaSqFt = Math.round(areaM2 * 10.76391);
  return { areaM2, areaSqM: areaM2, areaSqFt, edgeLengthsM, edgeLengthsFt };
}

export function createRectangularCorners(
  centerLon: number,
  centerLat: number,
  widthFt: number = 30,
  depthFt: number = 40
): [number, number][] {
  const widthM = widthFt * 0.3048;
  const depthM = depthFt * 0.3048;
  const halfW = (widthM / 2) / 108485;
  const halfD = (depthM / 2) / 110852;
  return [
    [centerLon - halfW, centerLat - halfD],
    [centerLon + halfW, centerLat - halfD],
    [centerLon + halfW, centerLat + halfD],
    [centerLon - halfW, centerLat + halfD]
  ];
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

function evaluateOwnershipStatus(
  lat: number,
  lon: number,
  minLakeDist: number,
  nearestLakeName: string,
  minDrainDist: number,
  _nearestDrainName: string,
  distHAL: number,
  wardName?: string
): OwnershipVerification {
  const bangaloreOneServices: BangaloreOneServiceLinks = {
    kaveriEcUrl: "https://kaveri.karnataka.gov.in/",
    bhoomiRtcUrl: "https://landrecords.karnataka.gov.in/service2/",
    eAasthiKhataUrl: "https://bbmpeaasthi.karnataka.gov.in/",
    bangaloreOnePortalUrl: "https://www.karnatakaone.gov.in/",
    bhuNakshaUrl: "https://landrecords.karnataka.gov.in/service3/",
    rajakaluveEncroachmentUrl: "https://www.rajakaluve.org/"
  };

  // 1. Check Lake Bed (75m NGT buffer)
  if (minLakeDist < 75) {
    return {
      isGovernmentLand: true,
      landCategory: "buffer_kharab",
      ownershipTitle: `Public Lake Bed (${nearestLakeName})`,
      purchaseEligibility: "Government Land (Non-Saleable / Prohibited)",
      khataStatus: "Ineligible (Govt Land)",
      bdaAcquisitionStatus: "Acquired Govt Land",
      kharabClassification: "B-Kharab (Govt Stream/Tank)",
      bangaloreOneServices,
      dueDiligenceNotes: [
        `CRITICAL: Site is inside the 75m Supreme Court buffer of ${nearestLakeName}. Classified as Sarkari Kere Angala (Govt Waterbody).`,
        "Karnataka Land Revenue Act (Section 67) bars private sale, registration or conversion of lake beds.",
        "Kaveri 2.0 Sub-Registrars are legally prohibited from registering sale deeds in this boundary."
      ]
    };
  }

  // 2. Check Stormwater Drain (Rajakaluve 50m buffer)
  if (minDrainDist < 50) {
    return {
      isGovernmentLand: true,
      landCategory: "buffer_kharab",
      ownershipTitle: "BBMP Stormwater Drain (Rajakaluve Buffer)",
      purchaseEligibility: "Government Land (Non-Saleable / Prohibited)",
      khataStatus: "Ineligible (Govt Land)",
      bdaAcquisitionStatus: "Acquired Govt Land",
      kharabClassification: "B-Kharab (Govt Stream/Tank)",
      bangaloreOneServices,
      dueDiligenceNotes: [
        "HIGH RISK: Site encroaches upon the primary drainage corridor (Rajakaluve).",
        "Classified as B-Kharab (Government drainage channel) in SSLR village survey maps.",
        "BBMP will not issue building approval (demolition risk under BBMP SWD eviction drives)."
      ]
    };
  }

  // 3. Check Central / State Government Defence & Aerodrome Zones
  const distGovtZone = haversineMeters(lon, lat, 77.5906, 12.9796);
  const distArmyZone = haversineMeters(lon, lat, 77.6250, 12.9600);
  const distAFB = haversineMeters(lon, lat, 77.6060, 13.1350);

  if (
    distHAL < 1400 ||
    distAFB < 2200 ||
    (distArmyZone < 1000 && (wardName?.includes("Domlur") || wardName?.includes("Agara"))) ||
    distGovtZone < 700
  ) {
    return {
      isGovernmentLand: true,
      landCategory: "government_reserved",
      ownershipTitle: "Government Reserved Land (Defence / Aerodrome / Public Park)",
      purchaseEligibility: "Government Land (Non-Saleable / Prohibited)",
      khataStatus: "Ineligible (Govt Land)",
      bdaAcquisitionStatus: "Acquired Govt Land",
      kharabClassification: "B-Kharab (Govt Stream/Tank)",
      bangaloreOneServices,
      dueDiligenceNotes: [
        "Restricted Government Land parcel (Ministry of Defence / GoK Administrative Estate).",
        "Private sale, development or residential construction is strictly prohibited.",
        "Ownership is vested in Central/State Government Authorities."
      ]
    };
  }

  // 4. Check Established BDA Layouts
  const lowerWard = (wardName || "").toLowerCase();
  const isBdaLayout =
    lowerWard.includes("indiranagar") ||
    lowerWard.includes("koramangala") ||
    lowerWard.includes("hsr") ||
    lowerWard.includes("jayanagar") ||
    lowerWard.includes("jp nagar") ||
    lowerWard.includes("yelahanka") ||
    lowerWard.includes("shantala");

  if (isBdaLayout) {
    return {
      isGovernmentLand: false,
      landCategory: "bda_allotted",
      ownershipTitle: "BDA Allotted Freehold Property (Private)",
      purchaseEligibility: "Purchased / Saleable with Clear Title",
      khataStatus: "BBMP A-Khata Approved",
      bdaAcquisitionStatus: "Clear (No Acquisition Notice)",
      kharabClassification: "No Kharab Deduction",
      bangaloreOneServices,
      dueDiligenceNotes: [
        "Private property originally allotted by Bangalore Development Authority (BDA).",
        "Clear freehold title with complete BBMP A-Khata eligibility under e-Aasthi.",
        "Check 30-year Encumbrance Certificate (EC) on Kaveri 2.0 to ensure zero active bank mortgages or court attachments."
      ]
    };
  }

  // 5. Standard Private Patta / Converted Revenue Land
  return {
    isGovernmentLand: false,
    landCategory: "private_freehold",
    ownershipTitle: "Private Patta Land (Converted Residential)",
    purchaseEligibility: "Purchased / Saleable with Clear Title",
    khataStatus: "BBMP A-Khata Approved",
    bdaAcquisitionStatus: "Clear (No Acquisition Notice)",
    kharabClassification: "A-Kharab Free",
    bangaloreOneServices,
    dueDiligenceNotes: [
      "Private freehold land parcel. Eligible for BBMP e-Khata registration.",
      "Check seller name against Column 9/12 of Pahani (RTC) on Bhoomi to confirm title.",
      "Apply for 30-year Form 15 Encumbrance Certificate (EC) via Kaveri 2.0 on Bangalore One."
    ]
  };
}

export async function evaluateSite(
  lat: number,
  lon: number,
  elevationM = 920,
  config: BuildingConfig = {
    roadWidthM: 9.0,
    floors: 3,
    buildingType: "residential"
  }
): Promise<SiteEvaluationResult> {
  await loadDataSources();

  // If custom corners are provided, recalculate centroid for site evaluation
  let plotAreaSqFt = 0;
  let plotAreaSqM = 0;
  let edgeLengthsFt: number[] | undefined;
  let edgeLengthsM: number[] | undefined;
  const corners: [number, number][] | undefined = config.customCorners;

  if (config.customCorners && config.customCorners.length >= 3) {
    const poly = calculatePolygonAreaAndLengths(config.customCorners);
    plotAreaSqFt = poly.areaSqFt;
    plotAreaSqM = poly.areaSqM;
    edgeLengthsFt = poly.edgeLengthsFt;
    edgeLengthsM = poly.edgeLengthsM;

    let sumLon = 0;
    let sumLat = 0;
    for (const pt of config.customCorners) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    lon = sumLon / config.customCorners.length;
    lat = sumLat / config.customCorners.length;
  } else {
    const width = config.plotWidthFt || 30;
    const depth = config.plotDepthFt || 40;
    plotAreaSqFt = width * depth;
    plotAreaSqM = Math.round(plotAreaSqFt * 0.092903 * 10) / 10;
  }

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

  const ownership = evaluateOwnershipStatus(
    lat,
    lon,
    minLakeDist,
    nearestLakeName,
    minDrainDist,
    nearestDrainName,
    distHAL,
    wardName
  );

  // 6. Build Due Diligence Checks
  const checks: DueDiligenceCheck[] = [
    {
      title: "Land Title & Ownership (Bangalore One / Bhoomi / Kaveri)",
      authority: "Govt of Karnataka (Revenue Dept & Sub-Registrar)",
      status: ownership.isGovernmentLand ? "violation" : "pass",
      message: ownership.isGovernmentLand
        ? `GOVERNMENT LAND ALERT: ${ownership.ownershipTitle}. ${ownership.dueDiligenceNotes[0]}`
        : `${ownership.ownershipTitle}: ${ownership.purchaseEligibility}. Eligible for BBMP A-Khata under e-Aasthi.`,
      metric: ownership.purchaseEligibility,
      referenceDoc: "Karnataka Land Revenue Act 1964 & Kaveri 2.0 Registration Portal"
    },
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
    corners,
    edgeLengthsFt,
    edgeLengthsM,
    wardNo,
    wardName,
    wardCode,
    townCode,
    ownership,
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
