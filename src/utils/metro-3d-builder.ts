/**
 * 3D Namma Metro Network Builder for Bengaluru Digital Twin
 * 
 * Accurately models real-world BMRCL civil infrastructure:
 * 1. Continuous Prestressed Concrete Viaduct Deck with smooth rounded corners (Cesium.CornerType.ROUNDED)
 * 2. Continuous Dual Parapet Crash Barriers in official line colors (Purple, Green, Yellow, Blue)
 * 3. Continuous Ballastless Track Bed Plinths & 1435mm Standard-Gauge Steel Rails
 * 4. Concrete Pier Plinths (Foundation footings on road median)
 * 5. Cylindrical Reinforced Concrete Piers (Pillars stopping strictly below pier cap at 11m)
 * 6. Cantilevered T-Pylon Hammerhead Pier Caps with Neoprene Bearings flush under the deck (11m to 12.2m)
 * 7. Subterranean Underground Tunnel Tubes inside the earth (-14m)
 * 8. Metro Stations as clean points (preserving Cesium's 3D OSM buildings without clashing boxes)
 * 9. Subterranean Underground Stations plunging inside the earth (-12m to -18m) with access shafts
 * 10. High-Fidelity 6-Coach BMRCL Namma Metro Trainsets
 */

import { MetroLine3D } from "@/data/bengaluru-metro-3d";

interface TrainPlacement {
  id: string;
  lineId: string;
  name: string;
  lon: number;
  lat: number;
  trackOffsetMeters: number; // +2.0m for up-track, -2.0m for down-track
  isWestbound?: boolean;
}

const ICONIC_METRO_TRAINS: TrainPlacement[] = [
  // Purple Line: Indiranagar Viaduct (Eastbound toward Whitefield)
  {
    id: "train-purple-indiranagar",
    lineId: "purple-line",
    name: "Namma Metro 6-Coach Train (Indiranagar)",
    lon: 77.6360,
    lat: 12.9782,
    trackOffsetMeters: 2.0
  },
  // Purple Line: MG Road / Trinity (Westbound toward Majestic)
  {
    id: "train-purple-mgroad",
    lineId: "purple-line",
    name: "Namma Metro 6-Coach Train (MG Road / Trinity)",
    lon: 77.6185,
    lat: 12.9727,
    trackOffsetMeters: -2.0,
    isWestbound: true
  },
  // Purple Line: Whitefield Kadugodi Terminus
  {
    id: "train-purple-whitefield",
    lineId: "purple-line",
    name: "Namma Metro Train (Whitefield Kadugodi)",
    lon: 77.7555,
    lat: 12.9906,
    trackOffsetMeters: 2.0
  },
  // Green Line: South End Circle / Lalbagh
  {
    id: "train-green-lalbagh",
    lineId: "green-line",
    name: "Namma Metro Train (Lalbagh / South End)",
    lon: 77.5802,
    lat: 12.9465,
    trackOffsetMeters: -2.0,
    isWestbound: true
  },
  // Yellow Line: Electronic City Elevated Corridor
  {
    id: "train-yellow-ecity",
    lineId: "yellow-line",
    name: "Namma Metro Driverless Train (Electronic City)",
    lon: 77.6625,
    lat: 12.8580,
    trackOffsetMeters: 2.0
  },
  // Blue Line: Central Silk Board Interchange
  {
    id: "train-blue-silkboard",
    lineId: "blue-line",
    name: "Namma Metro Train (Central Silk Board)",
    lon: 77.6240,
    lat: 12.9180,
    trackOffsetMeters: 2.0
  }
];

/**
 * Metric distance in meters between two lon/lat coordinates in Bengaluru (~12.97° N, 77.6° E).
 */
function distanceMeters(p1: [number, number], p2: [number, number]): number {
  const dx = (p2[0] - p1[0]) * 108450;
  const dy = (p2[1] - p1[1]) * 110852;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculates track tangent heading (radians clockwise from North) from p1 to p2.
 */
function calculateHeading(p1: [number, number], p2: [number, number]): number {
  const dx = (p2[0] - p1[0]) * 108450;
  const dy = (p2[1] - p1[1]) * 110852;
  return Math.atan2(dx, dy);
}

/**
 * Offsets an individual point laterally by offsetMeters along a perpendicular heading.
 */
function offsetPoint(
  lon: number,
  lat: number,
  heading: number,
  offsetMeters: number
): [number, number] {
  const perpHeading = heading + Math.PI / 2;
  const offLon = (Math.sin(perpHeading) * offsetMeters) / 108450;
  const offLat = (Math.cos(perpHeading) * offsetMeters) / 110852;
  return [lon + offLon, lat + offLat];
}

/**
 * Computes an entire parallel offset polyline along a polyline's vertex normal bisectors.
 */
function computeOffsetLine(
  coords: [number, number][],
  offsetMeters: number
): [number, number][] {
  const n = coords.length;
  if (n === 0) return [];
  if (n === 1) return [coords[0]];

  const result: [number, number][] = [];

  for (let i = 0; i < n; i++) {
    let heading = 0;
    if (i === 0) {
      heading = calculateHeading(coords[0], coords[1]);
    } else if (i === n - 1) {
      heading = calculateHeading(coords[n - 2], coords[n - 1]);
    } else {
      const h1 = calculateHeading(coords[i - 1], coords[i]);
      const h2 = calculateHeading(coords[i], coords[i + 1]);
      let diff = h2 - h1;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      heading = h1 + diff / 2;
    }
    const perp = heading + Math.PI / 2;
    const offLon = (Math.sin(perp) * offsetMeters) / 108450;
    const offLat = (Math.cos(perp) * offsetMeters) / 110852;
    result.push([coords[i][0] + offLon, coords[i][1] + offLat]);
  }

  return result;
}

/**
 * Filters out duplicate or ultra-close consecutive points (<0.4m) to avoid degenerate corridor geometry.
 */
function cleanCoordinates(coords: [number, number][]): [number, number][] {
  if (coords.length < 2) return coords;
  const result: [number, number][] = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    const prev = result[result.length - 1];
    const curr = coords[i];
    if (distanceMeters(prev, curr) >= 0.4) {
      result.push(curr);
    }
  }
  return result;
}

/**
 * Determines whether a location along a metro line is part of Bengaluru's underground tunnels:
 * - Purple Line East-West Tunnel (between Magadi Rd and MG Road): ~77.561° E to ~77.603° E
 * - Green Line North-South Tunnel (between Mantri Square and National College): 12.955° N to 12.984° N
 */
function isUndergroundPoint(lineId: string, lon: number, lat: number): boolean {
  if (lineId === "purple-line") {
    return lon >= 77.561 && lon <= 77.603;
  }
  if (lineId === "green-line") {
    return lat >= 12.955 && lat <= 12.984 && lon >= 77.568 && lon <= 77.578;
  }
  return false;
}

interface RouteSegment {
  isUnderground: boolean;
  coords: [number, number][];
}

/**
 * Partitions a line's coordinate path into contiguous elevated or underground segments.
 */
function partitionRouteSegments(
  lineId: string,
  rawCoords: [number, number][]
): RouteSegment[] {
  const coords = cleanCoordinates(rawCoords);
  if (coords.length === 0) return [];

  const segments: RouteSegment[] = [];
  let currentSeg: RouteSegment = {
    isUnderground: isUndergroundPoint(lineId, coords[0][0], coords[0][1]),
    coords: [coords[0]]
  };

  for (let i = 1; i < coords.length; i++) {
    const pt = coords[i];
    const ug = isUndergroundPoint(lineId, pt[0], pt[1]);
    if (ug === currentSeg.isUnderground) {
      currentSeg.coords.push(pt);
    } else {
      // Add transition point to current segment before closing it to seal portal gap
      currentSeg.coords.push(pt);
      segments.push(currentSeg);
      currentSeg = {
        isUnderground: ug,
        coords: [pt]
      };
    }
  }

  if (currentSeg.coords.length > 0) {
    segments.push(currentSeg);
  }

  return segments;
}

/**
 * Resamples a raw coordinate path into evenly-spaced pillar nodes (every targetSpacingMeters).
 */
function resamplePath(
  coords: [number, number][],
  targetSpacingMeters = 36.0
): [number, number][] {
  if (coords.length < 2) return coords;

  const result: [number, number][] = [coords[0]];
  let accumulatedDist = 0.0;

  for (let i = 0; i < coords.length - 1; i++) {
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const segLen = distanceMeters(p1, p2);

    if (segLen < 0.1) continue;

    accumulatedDist += segLen;

    while (accumulatedDist >= targetSpacingMeters) {
      accumulatedDist -= targetSpacingMeters;
      const frac = Math.max(0.0, Math.min(1.0, 1.0 - accumulatedDist / segLen));
      const lon = p1[0] + frac * (p2[0] - p1[0]);
      const lat = p1[1] + frac * (p2[1] - p1[1]);
      result.push([lon, lat]);
    }
  }

  const lastRaw = coords[coords.length - 1];
  const lastResampled = result[result.length - 1];
  if (distanceMeters(lastResampled, lastRaw) > 12.0) {
    result.push(lastRaw);
  }

  return result;
}

/**
 * Finds track heading at any arbitrary lon/lat along the path.
 */
function getHeadingAtPoint(
  coords: [number, number][],
  lon: number,
  lat: number
): number {
  let closestDist = Infinity;
  let bestIdx = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const dLon = coords[i][0] - lon;
    const dLat = coords[i][1] - lat;
    const distSq = dLon * dLon + dLat * dLat;
    if (distSq < closestDist) {
      closestDist = distSq;
      bestIdx = i;
    }
  }

  const p1 = coords[bestIdx];
  const p2 = coords[Math.min(coords.length - 1, bestIdx + 1)];
  return calculateHeading(p1, p2);
}

/**
 * Constructs structural elevated pillars with plinth footings and hammerhead pier caps (T-pylons).
 * 
 * ACCURATE STRUCTURAL VERTICAL STACKING:
 * - Deck Top: deckHeight (14.0m)
 * - Deck Bottom: deckHeight - 1.8m (12.2m)
 * - Pier Cap: deckHeight - 3.0m (11.0m) to deckHeight - 1.8m (12.2m) -> sits flush under the deck!
 * - Pier Column: 0.6m to deckHeight - 3.0m (11.0m) -> CANNOT punch through deck!
 * - Foundation Plinth: 0.0m to 0.6m
 */
function constructPillars(
  Cesium: any,
  dataSource: any,
  nodes: [number, number][],
  deckHeight: number
) {
  const distCondition = new Cesium.DistanceDisplayCondition(0, 8500);
  const concreteColor = Cesium.Color.fromCssColorString("#71717a");
  const plinthColor = Cesium.Color.fromCssColorString("#52525b");
  const capColor = Cesium.Color.fromCssColorString("#3f3f46");
  const bearingColor = Cesium.Color.fromCssColorString("#18181b");

  // Vertical structural dimensions
  const plinthHeight = 0.6;
  const deckBottom = deckHeight - 1.8;
  const capThickness = 1.2;
  const capTop = deckBottom;
  const capBottom = capTop - capThickness; // e.g. 11.0m
  const capCenterZ = capBottom + capThickness / 2; // e.g. 11.6m

  const shaftBottom = plinthHeight; // 0.6m
  const shaftTop = capBottom; // e.g. 11.0m
  const shaftLength = Math.max(2.0, shaftTop - shaftBottom); // e.g. 10.4m
  const shaftCenterZ = shaftBottom + shaftLength / 2; // e.g. 5.8m

  for (let i = 0; i < nodes.length; i++) {
    const pt = nodes[i];
    const nextPt = nodes[Math.min(nodes.length - 1, i + 1)];
    const prevPt = nodes[Math.max(0, i - 1)];

    const heading = i === nodes.length - 1 ? calculateHeading(prevPt, pt) : calculateHeading(pt, nextPt);
    const hpr = new Cesium.HeadingPitchRoll(heading, 0, 0);

    // 1. Ground Foundation Plinth (Footing on median)
    dataSource.entities.add({
      name: "Metro Pillar Foundation Plinth",
      position: Cesium.Cartesian3.fromDegrees(pt[0], pt[1], plinthHeight / 2),
      cylinder: {
        length: plinthHeight,
        topRadius: 1.85,
        bottomRadius: 2.15,
        material: plinthColor,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: distCondition
      }
    });

    // 2. Concrete Column Pier Shaft (Stops strictly below pier cap at shaftTop)
    dataSource.entities.add({
      name: "Metro Concrete Pier Column",
      position: Cesium.Cartesian3.fromDegrees(pt[0], pt[1], shaftCenterZ),
      cylinder: {
        length: shaftLength,
        topRadius: 1.35,
        bottomRadius: 1.5,
        material: concreteColor,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: distCondition
      }
    });

    // 3. Cantilevered Hammerhead Pier Cap (T-Pylon Head sitting flush right under deck)
    const capPos = Cesium.Cartesian3.fromDegrees(pt[0], pt[1], capCenterZ);
    const capOrient = Cesium.Transforms.headingPitchRollQuaternion(capPos, hpr);
    dataSource.entities.add({
      name: "Metro Hammerhead Pier Cap",
      position: capPos,
      orientation: capOrient,
      box: {
        dimensions: new Cesium.Cartesian3(8.4, 2.6, capThickness),
        material: capColor,
        outline: false,
        outlineColor: Cesium.Color.fromCssColorString("#27272a"),
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: distCondition
      }
    });

    // 4. Twin Elastomeric Bearing Pads (Neoprene Pads supporting deck girders)
    const [leftPadLon, leftPadLat] = offsetPoint(pt[0], pt[1], heading, -2.1);
    const [rightPadLon, rightPadLat] = offsetPoint(pt[0], pt[1], heading, 2.1);
    const bearingZ = capTop - 0.08;

    dataSource.entities.add({
      name: "Left Bearing Pad",
      position: Cesium.Cartesian3.fromDegrees(leftPadLon, leftPadLat, bearingZ),
      orientation: capOrient,
      box: {
        dimensions: new Cesium.Cartesian3(1.2, 1.2, 0.16),
        material: bearingColor,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4000)
      }
    });

    dataSource.entities.add({
      name: "Right Bearing Pad",
      position: Cesium.Cartesian3.fromDegrees(rightPadLon, rightPadLat, bearingZ),
      orientation: capOrient,
      box: {
        dimensions: new Cesium.Cartesian3(1.2, 1.2, 0.16),
        material: bearingColor,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4000)
      }
    });
  }
}

/**
 * Constructs continuous 3D viaduct corridor ribbons along elevated segments, and subterranean
 * tunnel tubes along underground segments.
 * 
 * Uses Cesium CorridorGraphics with CornerType.ROUNDED so the deck and parapets flow in ONE
 * seamless, uninterrupted ribbon with clean, mitered/rounded corners.
 */
function constructContinuousViaduct(
  Cesium: any,
  dataSource: any,
  line: MetroLine3D
) {
  const deckColor = Cesium.Color.fromCssColorString("#52525b");
  const parapetColor = Cesium.Color.fromCssColorString(line.color);
  const trackBedColor = Cesium.Color.fromCssColorString("#334155");
  const railColor = Cesium.Color.fromCssColorString("#e2e8f0");
  const centralTroughColor = Cesium.Color.fromCssColorString("#1e293b");

  const segments = partitionRouteSegments(line.id, line.coordinates);

  segments.forEach((seg, sIdx) => {
    if (seg.coords.length < 2) return;

    if (seg.isUnderground) {
      // Subterranean Tunnel Tube (-14m inside the earth)
      const tunnelFlat = seg.coords.flatMap(([lon, lat]) => [lon, lat]);
      dataSource.entities.add({
        name: `${line.name} Subterranean Tunnel Tube [Seg ${sIdx + 1}]`,
        corridor: {
          positions: Cesium.Cartesian3.fromDegreesArray(tunnelFlat),
          width: 6.4,
          height: -12.0,
          extrudedHeight: -16.2,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          cornerType: Cesium.CornerType.ROUNDED,
          material: Cesium.Color.fromCssColorString("#0891b2").withAlpha(0.6),
          outline: false,
          outlineColor: Cesium.Color.fromCssColorString("#06b6d4"),
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 8000)
        }
      });
      return;
    }

    // Elevated Section:
    const deckHeight = line.deckHeight;
    const elevatedFlat = seg.coords.flatMap(([lon, lat]) => [lon, lat]);

    // 1. One Continuous Viaduct Deck Ribbon with smooth rounded corners
    dataSource.entities.add({
      name: `${line.name} Continuous Viaduct Deck [Seg ${sIdx + 1}]`,
      corridor: {
        positions: Cesium.Cartesian3.fromDegreesArray(elevatedFlat),
        width: 8.4,
        height: deckHeight,
        extrudedHeight: deckHeight - 1.8,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        cornerType: Cesium.CornerType.ROUNDED,
        material: deckColor,
        outline: false,
        outlineColor: Cesium.Color.fromCssColorString("#27272a"),
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 16000)
      }
    });

    // 2. Left Continuous Parapet Barrier Wall (Line Color Accent Ribbon)
    const leftParapetCoords = computeOffsetLine(seg.coords, -4.0);
    dataSource.entities.add({
      name: `${line.name} Left Parapet Barrier [Seg ${sIdx + 1}]`,
      corridor: {
        positions: Cesium.Cartesian3.fromDegreesArray(
          leftParapetCoords.flatMap(([lon, lat]) => [lon, lat])
        ),
        width: 0.5,
        height: deckHeight + 0.95,
        extrudedHeight: deckHeight,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        cornerType: Cesium.CornerType.ROUNDED,
        material: parapetColor,
        outline: false,
        outlineColor: Cesium.Color.WHITE,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 12000)
      }
    });

    // 3. Right Continuous Parapet Barrier Wall (Line Color Accent Ribbon)
    const rightParapetCoords = computeOffsetLine(seg.coords, 4.0);
    dataSource.entities.add({
      name: `${line.name} Right Parapet Barrier [Seg ${sIdx + 1}]`,
      corridor: {
        positions: Cesium.Cartesian3.fromDegreesArray(
          rightParapetCoords.flatMap(([lon, lat]) => [lon, lat])
        ),
        width: 0.5,
        height: deckHeight + 0.95,
        extrudedHeight: deckHeight,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        cornerType: Cesium.CornerType.ROUNDED,
        material: parapetColor,
        outline: false,
        outlineColor: Cesium.Color.WHITE,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 12000)
      }
    });

    // 4. Up-Line Track Plinth (Left Track Bed Ribbon)
    const leftTrackCoords = computeOffsetLine(seg.coords, -2.0);
    dataSource.entities.add({
      name: `${line.name} Up-Line Track Bed [Seg ${sIdx + 1}]`,
      corridor: {
        positions: Cesium.Cartesian3.fromDegreesArray(
          leftTrackCoords.flatMap(([lon, lat]) => [lon, lat])
        ),
        width: 2.1,
        height: deckHeight + 0.12,
        extrudedHeight: deckHeight,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        cornerType: Cesium.CornerType.ROUNDED,
        material: trackBedColor,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 6500)
      }
    });

    // 5. Down-Line Track Plinth (Right Track Bed Ribbon)
    const rightTrackCoords = computeOffsetLine(seg.coords, 2.0);
    dataSource.entities.add({
      name: `${line.name} Down-Line Track Bed [Seg ${sIdx + 1}]`,
      corridor: {
        positions: Cesium.Cartesian3.fromDegreesArray(
          rightTrackCoords.flatMap(([lon, lat]) => [lon, lat])
        ),
        width: 2.1,
        height: deckHeight + 0.12,
        extrudedHeight: deckHeight,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        cornerType: Cesium.CornerType.ROUNDED,
        material: trackBedColor,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 6500)
      }
    });

    // 6. Dual Steel Rails (1435mm Standard-Gauge Silver Railheads)
    const railOffsets = [-2.55, -1.45, 1.45, 2.55];
    railOffsets.forEach((off, rIdx) => {
      const railCoords = computeOffsetLine(seg.coords, off);
      dataSource.entities.add({
        name: `${line.name} Steel Rail ${rIdx + 1} [Seg ${sIdx + 1}]`,
        corridor: {
          positions: Cesium.Cartesian3.fromDegreesArray(
            railCoords.flatMap(([lon, lat]) => [lon, lat])
          ),
          width: 0.15,
          height: deckHeight + 0.22,
          extrudedHeight: deckHeight + 0.11,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          cornerType: Cesium.CornerType.ROUNDED,
          material: railColor,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4500)
        }
      });
    });

    // 7. Central Power & Utility Cable Trough
    dataSource.entities.add({
      name: `${line.name} Central Cable Trough [Seg ${sIdx + 1}]`,
      corridor: {
        positions: Cesium.Cartesian3.fromDegreesArray(elevatedFlat),
        width: 1.0,
        height: deckHeight + 0.08,
        extrudedHeight: deckHeight,
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        extrudedHeightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        cornerType: Cesium.CornerType.ROUNDED,
        material: centralTroughColor,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4500)
      }
    });

    // 8. Civil Structural Pillars along this elevated segment (every ~36m)
    const pillarNodes = resamplePath(seg.coords, 36.0);
    constructPillars(Cesium, dataSource, pillarNodes, deckHeight);
  });
}

/**
 * Constructs metro stations as clean points and badges (preserving Cesium's 3D OSM buildings).
 * Underground stations go down into the earth (-depthM) with a subterranean glow and vertical access shaft.
 */
function constructMetroStations(
  Cesium: any,
  dataSource: any,
  line: MetroLine3D
) {
  line.stations.forEach((stn) => {
    const isUG = Boolean(stn.isUnderground || isUndergroundPoint(line.id, stn.lon, stn.lat));
    const depth = stn.depthM || 14;

    if (isUG) {
      // 1. Subterranean Station Platform Point (goes inside the earth: -depth meters)
      dataSource.entities.add({
        name: `${stn.name} Metro Station (Underground -${depth}m)`,
        position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, -depth),
        properties: {
          category: "Metro Station",
          stationCode: stn.code,
          metroLine: line.name,
          stationType: "Underground",
          depthMeters: depth,
          description: `Underground station along ${line.name}. Platform depth: -${depth}m below surface level.`
        },
        point: {
          pixelSize: 13,
          color: Cesium.Color.fromCssColorString("#06b6d4"), // Subterranean glowing cyan
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 3,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
        }
      });

      // 2. Subterranean Circular Platform Chamber Disc (-depth)
      dataSource.entities.add({
        name: `${stn.name} Underground Chamber`,
        position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, -depth),
        cylinder: {
          length: 2.2,
          topRadius: 8.5,
          bottomRadius: 8.5,
          material: Cesium.Color.fromCssColorString("#0891b2").withAlpha(0.45),
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 6000)
        }
      });

      // 3. Street Surface Entrance Marker (Ground level 0.5m)
      dataSource.entities.add({
        name: `${stn.name} Street Entrance`,
        position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, 0.5),
        point: {
          pixelSize: 8,
          color: Cesium.Color.fromCssColorString(line.color),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        }
      });

      // 4. Vertical Subterranean Access Shaft (penetrating into ground from 0m down to -depth)
      dataSource.entities.add({
        name: `${stn.name} Subsurface Access Shaft`,
        position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, -depth / 2),
        cylinder: {
          length: depth,
          topRadius: 1.4,
          bottomRadius: 1.4,
          material: Cesium.Color.fromCssColorString("#06b6d4").withAlpha(0.55),
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 5000)
        }
      });
    } else {
      // Elevated Station: clean point without synthetic 3D building clash
      // 1. Elevated Platform Point (at viaduct deck height)
      dataSource.entities.add({
        name: `${stn.name} Metro Station (Elevated)`,
        position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, stn.height),
        properties: {
          category: "Metro Station",
          stationCode: stn.code,
          metroLine: line.name,
          stationType: "Elevated",
          deckHeight: stn.height,
          description: `Elevated station along ${line.name}. Station Code: ${stn.code}`
        },
        point: {
          pixelSize: 11,
          color: Cesium.Color.fromCssColorString(line.color),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2.5,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
        }
      });

      // 2. Street Level Entrance Point
      dataSource.entities.add({
        name: `${stn.name} Street Entry`,
        position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, 0.4),
        point: {
          pixelSize: 6,
          color: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.fromCssColorString(line.color),
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        }
      });

      // 3. Thin Vertical Access Column (linking ground to deck)
      dataSource.entities.add({
        name: `${stn.name} Access Column`,
        position: Cesium.Cartesian3.fromDegrees(stn.lon, stn.lat, stn.height / 2),
        cylinder: {
          length: stn.height,
          topRadius: 0.45,
          bottomRadius: 0.45,
          material: Cesium.Color.fromCssColorString(line.color).withAlpha(0.55),
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4500)
        }
      });
    }
  });
}

/**
 * Builds realistic 6-coach BMRCL stainless-steel Metro Trains with aerodynamic nose, panoramic window bands,
 * livery stripes, and roof HVAC pods.
 */
function buildMetroTrain(
  Cesium: any,
  dataSource: any,
  train: TrainPlacement,
  line: MetroLine3D
) {
  let heading = getHeadingAtPoint(line.coordinates, train.lon, train.lat);
  if (train.isWestbound) {
    heading += Math.PI;
  }

  // Offset train laterally to sit on the proper track (Up-line or Down-line)
  const [centerLon, centerLat] = offsetPoint(train.lon, train.lat, heading, train.trackOffsetMeters);
  const railHeight = line.deckHeight + 0.25;
  const coachHeight = railHeight + 1.8;

  const coachLength = 20.2;
  const coachSpacing = 21.2;

  for (let c = 0; c < 6; c++) {
    const distFromCenter = (c - 2.5) * coachSpacing;
    const cLon = centerLon + (Math.sin(heading) * distFromCenter) / 108450;
    const cLat = centerLat + (Math.cos(heading) * distFromCenter) / 110852;

    const cPos = Cesium.Cartesian3.fromDegrees(cLon, cLat, coachHeight);
    const hpr = new Cesium.HeadingPitchRoll(heading, 0, 0);
    const cOrient = Cesium.Transforms.headingPitchRollQuaternion(cPos, hpr);

    // 1. Stainless Steel Coach Body
    dataSource.entities.add({
      name: `${train.name} - Car ${c + 1}`,
      position: cPos,
      orientation: cOrient,
      properties: {
        category: "Namma Metro",
        coachNumber: c + 1,
        metroLine: line.name
      },
      box: {
        dimensions: new Cesium.Cartesian3(2.88, coachLength, 3.2),
        material: Cesium.Color.fromCssColorString("#cbd5e1"),
        outline: false,
        outlineColor: Cesium.Color.fromCssColorString("#64748b"),
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 5500)
      }
    });

    // 2. Panoramic Tinted Window Band
    dataSource.entities.add({
      name: `${train.name} Windows`,
      position: Cesium.Cartesian3.fromDegrees(cLon, cLat, coachHeight + 0.25),
      orientation: cOrient,
      box: {
        dimensions: new Cesium.Cartesian3(2.92, coachLength - 2.0, 1.1),
        material: Cesium.Color.fromCssColorString("#1e293b"),
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4500)
      }
    });

    // 3. Signature Namma Metro Line Color Livery Stripe
    dataSource.entities.add({
      name: `${train.name} Livery`,
      position: Cesium.Cartesian3.fromDegrees(cLon, cLat, coachHeight - 0.55),
      orientation: cOrient,
      box: {
        dimensions: new Cesium.Cartesian3(2.94, coachLength, 0.45),
        material: Cesium.Color.fromCssColorString(line.color),
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 5500)
      }
    });

    // 4. Roof AC Pods
    dataSource.entities.add({
      name: `${train.name} HVAC`,
      position: Cesium.Cartesian3.fromDegrees(cLon, cLat, coachHeight + 1.8),
      orientation: cOrient,
      box: {
        dimensions: new Cesium.Cartesian3(1.8, 5.5, 0.45),
        material: Cesium.Color.fromCssColorString("#94a3b8"),
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 3500)
      }
    });

    // 5. Front Driving Cab (Car 0) Dual LED Headlights
    if (c === 0) {
      const noseDist = coachLength / 2 + 0.3;
      const noseLon = cLon + (Math.sin(heading) * noseDist) / 108450;
      const noseLat = cLat + (Math.cos(heading) * noseDist) / 110852;

      dataSource.entities.add({
        name: "Metro Train LED Headlight",
        position: Cesium.Cartesian3.fromDegrees(noseLon, noseLat, coachHeight - 0.3),
        point: {
          pixelSize: 7,
          color: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.fromCssColorString("#fef08a"),
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4000)
        }
      });
    }

    // 6. Rear Driving Cab (Car 5) Red Taillight Markers
    if (c === 5) {
      const tailDist = -(coachLength / 2 + 0.3);
      const tailLon = cLon + (Math.sin(heading) * tailDist) / 108450;
      const tailLat = cLat + (Math.cos(heading) * tailDist) / 110852;

      dataSource.entities.add({
        name: "Metro Train Red Taillight",
        position: Cesium.Cartesian3.fromDegrees(tailLon, tailLat, coachHeight - 0.3),
        point: {
          pixelSize: 6,
          color: Cesium.Color.fromCssColorString("#ef4444"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 1,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 4000)
        }
      });
    }
  }
}

/**
 * Main construction entrypoint for 3D Namma Metro network.
 */
export function construct3DMetroNetwork(
  Cesium: any,
  metroDS: any,
  lines: MetroLine3D[]
) {
  lines.forEach((line) => {
    // 1. Continuous Viaduct ribbons, parapets, tracks, and properly stacked pillars
    constructContinuousViaduct(Cesium, metroDS, line);

    // 2. Ground-Level Surface Baseline Alignment (for high-altitude GIS navigation)
    metroDS.entities.add({
      name: `${line.name} Alignment Baseline`,
      polyline: {
        positions: Cesium.Cartesian3.fromDegreesArray(
          line.coordinates.flatMap(([lon, lat]) => [lon, lat])
        ),
        width: 3.5,
        material: Cesium.Color.fromCssColorString(line.color).withAlpha(0.65),
        clampToGround: true,
        classificationType: Cesium.ClassificationType.TERRAIN
      }
    });

    // 3. Metro Stations as clean points (Underground stations penetrate inside the earth -depthM)
    constructMetroStations(Cesium, metroDS, line);

    // 4. 3D Namma Metro Trainsets on this line
    ICONIC_METRO_TRAINS.filter((t) => t.lineId === line.id).forEach((train) => {
      buildMetroTrain(Cesium, metroDS, train, line);
    });
  });
}
