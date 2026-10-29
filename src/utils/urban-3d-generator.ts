/**
 * Urban 3D Procedural Generator Engine (Inspired by UrbanExport & GeoLibre)
 * Queries real OpenStreetMap building footprints and synthesizes 3D architectural urban scenes
 * complete with building solids, roofs, typology classification, and 3D trees.
 */

import { UrbanBuildingMesh } from "./urban-3d-exporter";
import { BENGALURU_3D_LANDMARKS } from "@/data/bengaluru-3d-landmarks";

/**
 * Standard Overpass API endpoints with automatic fallback
 */
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];

/**
 * Fetches real OpenStreetMap buildings within a bounding box using Overpass API
 */
export async function fetchLiveOSMBuildings(
  bounds: { south: number; west: number; north: number; east: number },
  timeoutSec = 12
): Promise<UrbanBuildingMesh[]> {
  const query = `
    [out:json][timeout:${timeoutSec}];
    (
      way["building"](${bounds.south.toFixed(5)},${bounds.west.toFixed(5)},${bounds.north.toFixed(5)},${bounds.east.toFixed(5)});
    );
    out body;
    >;
    out skel qt;
  `;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeoutSec * 1000);

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal
      });
      clearTimeout(id);

      if (!res.ok) continue;
      const data = await res.json();
      const buildings = parseOverpassToMeshes(data);
      if (buildings.length > 0) {
        return buildings;
      }
    } catch {
      // Try next endpoint
      continue;
    }
  }

  // Fallback to high-density procedural precinct if Overpass is unreachable
  return generateFallbackPrecinctMeshes(bounds);
}

/**
 * Parses raw Overpass API JSON elements into clean polygonal building meshes
 */
function parseOverpassToMeshes(data: any): UrbanBuildingMesh[] {
  if (!data || !data.elements) return [];

  // Map node id -> [lon, lat]
  const nodeMap = new Map<number, [number, number]>();
  for (const el of data.elements) {
    if (el.type === "node" && typeof el.lon === "number" && typeof el.lat === "number") {
      nodeMap.set(el.id, [el.lon, el.lat]);
    }
  }

  const meshes: UrbanBuildingMesh[] = [];

  for (const el of data.elements) {
    if (el.type === "way" && el.nodes && el.nodes.length >= 3 && el.tags) {
      const coords: [number, number][] = [];
      for (const nid of el.nodes) {
        const pt = nodeMap.get(nid);
        if (pt) coords.push(pt);
      }

      if (coords.length < 3) continue;

      const tags = el.tags || {};
      const rawName = tags.name || tags["addr:housename"] || "";

      // Determine height
      let height = 12; // default 3-4 storeys
      if (tags.height) {
        const parsed = parseFloat(tags.height);
        if (!isNaN(parsed) && parsed > 2) height = parsed;
      } else if (tags["building:levels"]) {
        const levels = parseFloat(tags["building:levels"]);
        if (!isNaN(levels) && levels > 0) height = levels * 3.2;
      } else {
        // Heuristic based on building tag
        const bldgType = tags.building?.toLowerCase() || "";
        if (bldgType.includes("apartments") || bldgType.includes("residential")) height = 16;
        else if (bldgType.includes("commercial") || bldgType.includes("office")) height = 24;
        else if (bldgType.includes("retail") || bldgType.includes("shop")) height = 8;
        else if (bldgType.includes("university") || bldgType.includes("school")) height = 18;
        else if (bldgType.includes("hospital")) height = 22;
        else if (bldgType.includes("hotel")) height = 32;
        else if (bldgType.includes("house")) height = 7;
      }

      // Typology classification (GeoLibre style)
      let type: UrbanBuildingMesh["type"] = "residential";
      const btag = (tags.building || "").toLowerCase();
      const amenity = (tags.amenity || "").toLowerCase();

      if (
        btag.includes("commercial") ||
        btag.includes("office") ||
        btag.includes("retail") ||
        amenity.includes("bank")
      ) {
        type = "commercial";
      } else if (
        amenity.includes("college") ||
        amenity.includes("university") ||
        amenity.includes("school") ||
        amenity.includes("hospital")
      ) {
        type = "institutional";
      } else if (
        amenity.includes("townhall") ||
        amenity.includes("courthouse") ||
        tags.government
      ) {
        type = "civic";
      }

      const displayName =
        rawName ||
        `${type.charAt(0).toUpperCase() + type.slice(1)} Structure (${height.toFixed(0)}m)`;

      meshes.push({
        id: `osm-${el.id}`,
        name: displayName,
        type,
        baseHeight: 0,
        height: Math.min(Math.max(height, 4), 160),
        coordinates: coords
      });
    }
  }

  return meshes;
}

/**
 * High-density fallback precinct generator when external network is offline
 */
export function generateFallbackPrecinctMeshes(bounds: {
  south: number;
  west: number;
  north: number;
  east: number;
}): UrbanBuildingMesh[] {
  const meshes: UrbanBuildingMesh[] = [];

  // 1. Add all landmarks intersecting the bounds
  for (const lm of BENGALURU_3D_LANDMARKS) {
    const centerLon = (lm.coordinates[0][0] + lm.coordinates[1][0]) / 2;
    const centerLat = (lm.coordinates[0][1] + lm.coordinates[2][1]) / 2;

    if (
      centerLon >= bounds.west &&
      centerLon <= bounds.east &&
      centerLat >= bounds.south &&
      centerLat <= bounds.north
    ) {
      meshes.push({
        id: `landmark-${lm.name.toLowerCase().replace(/\s+/g, "-")}`,
        name: lm.name,
        type: lm.type.toLowerCase().includes("judiciary") || lm.type.toLowerCase().includes("capitol")
          ? "civic"
          : "commercial",
        baseHeight: lm.height || 0,
        height: lm.extrudedHeight || 30,
        coordinates: lm.coordinates
      });
    }
  }

  // 2. Synthesize realistic surrounding neighborhood blocks if sparse
  const lonSpan = Math.abs(bounds.east - bounds.west) || 0.003;
  const latSpan = Math.abs(bounds.north - bounds.south) || 0.003;

  const rows = 4;
  const cols = 4;
  const dLon = (lonSpan * 0.7) / cols;
  const dLat = (latSpan * 0.7) / rows;

  let blockIdx = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bLon = bounds.west + (c + 0.5) * dLon + 0.0002;
      const bLat = bounds.south + (r + 0.5) * dLat + 0.0002;
      const w = dLon * 0.65;
      const h = dLat * 0.65;

      const types: UrbanBuildingMesh["type"][] = ["residential", "commercial", "residential", "institutional"];
      const bType = types[(r * cols + c) % types.length];
      const bHeight = 10 + ((r * 7 + c * 13) % 28);

      meshes.push({
        id: `block-${blockIdx}`,
        name: `Bengaluru Sector ${blockIdx} (${bType})`,
        type: bType,
        baseHeight: 0,
        height: bHeight,
        coordinates: [
          [bLon, bLat],
          [bLon + w, bLat],
          [bLon + w, bLat + h],
          [bLon, bLat + h],
          [bLon, bLat]
        ]
      });
      blockIdx++;
    }
  }

  return meshes;
}

/**
 * Creates 3D procedural trees (trunk + canopy) across Bengaluru parks and urban avenues
 */
export function populate3DTreesInCesium(
  Cesium: any,
  dataSource: any,
  trees: Array<{ lon: number; lat: number; height?: number; canopyRadius?: number }>
) {
  for (const tree of trees) {
    const h = tree.height || 6.5;
    const r = tree.canopyRadius || 2.4;
    const trunkH = h * 0.45;
    const canopyH = h * 0.75;

    // 1. Trunk (brown cylinder)
    dataSource.entities.add({
      position: Cesium.Cartesian3.fromDegrees(tree.lon, tree.lat, trunkH / 2),
      cylinder: {
        length: trunkH,
        topRadius: 0.22,
        bottomRadius: 0.32,
        material: Cesium.Color.fromCssColorString("#452f1e"),
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
      }
    });

    // 2. Canopy (lush organic green ellipsoid)
    dataSource.entities.add({
      position: Cesium.Cartesian3.fromDegrees(tree.lon, tree.lat, trunkH + canopyH * 0.45),
      ellipsoid: {
        radii: new Cesium.Cartesian3(r, r, canopyH * 0.55),
        material: Cesium.Color.fromCssColorString("#15803d"), // Forest emerald green
        heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND
      }
    });
  }
}

/**
 * Curated 3D tree coordinates across Bengaluru's signature green lungs
 * (Cubbon Park, Lalbagh, Vidhana Soudha avenues, Sankey Tank & Ulsoor promenades)
 */
export const BENGALURU_SIGNATURE_TREES = [
  // Cubbon Park perimeter & avenues
  { lon: 77.5925, lat: 12.9760, height: 7.2, canopyRadius: 2.8 },
  { lon: 77.5932, lat: 12.9754, height: 8.0, canopyRadius: 3.2 },
  { lon: 77.5941, lat: 12.9748, height: 7.5, canopyRadius: 2.9 },
  { lon: 77.5950, lat: 12.9742, height: 8.4, canopyRadius: 3.4 },
  { lon: 77.5958, lat: 12.9735, height: 7.0, canopyRadius: 2.7 },
  { lon: 77.5918, lat: 12.9768, height: 6.8, canopyRadius: 2.6 },
  { lon: 77.5908, lat: 12.9774, height: 7.6, canopyRadius: 3.0 },
  { lon: 77.5898, lat: 12.9782, height: 8.1, canopyRadius: 3.3 },
  { lon: 77.5935, lat: 12.9772, height: 7.4, canopyRadius: 2.9 },
  { lon: 77.5945, lat: 12.9765, height: 8.2, canopyRadius: 3.1 },
  { lon: 77.5955, lat: 12.9758, height: 7.8, canopyRadius: 3.0 },
  { lon: 77.5962, lat: 12.9750, height: 7.1, canopyRadius: 2.8 },

  // Vidhana Soudha & High Court Avenues
  { lon: 77.5895, lat: 12.9795, height: 6.5, canopyRadius: 2.5 },
  { lon: 77.5895, lat: 12.9802, height: 6.8, canopyRadius: 2.6 },
  { lon: 77.5928, lat: 12.9795, height: 6.4, canopyRadius: 2.4 },
  { lon: 77.5928, lat: 12.9803, height: 6.7, canopyRadius: 2.5 },

  // MG Road / Trinity boulevard trees
  { lon: 77.6050, lat: 12.9742, height: 6.2, canopyRadius: 2.3 },
  { lon: 77.6075, lat: 12.9743, height: 6.4, canopyRadius: 2.4 },
  { lon: 77.6100, lat: 12.9744, height: 6.5, canopyRadius: 2.5 },
  { lon: 77.6125, lat: 12.9745, height: 6.3, canopyRadius: 2.4 },
  { lon: 77.6150, lat: 12.9746, height: 6.6, canopyRadius: 2.5 },
  { lon: 77.6175, lat: 12.9747, height: 6.4, canopyRadius: 2.4 },

  // Sankey Tank shoreline promenade
  { lon: 77.5735, lat: 13.0075, height: 7.2, canopyRadius: 2.8 },
  { lon: 77.5745, lat: 13.0085, height: 7.5, canopyRadius: 2.9 },
  { lon: 77.5755, lat: 13.0092, height: 7.8, canopyRadius: 3.1 },
  { lon: 77.5768, lat: 13.0088, height: 7.4, canopyRadius: 2.7 },
  { lon: 77.5772, lat: 13.0078, height: 7.0, canopyRadius: 2.6 },

  // Ulsoor Lake perimeter
  { lon: 77.6210, lat: 12.9825, height: 7.5, canopyRadius: 3.0 },
  { lon: 77.6225, lat: 12.9840, height: 8.0, canopyRadius: 3.2 },
  { lon: 77.6240, lat: 12.9855, height: 7.8, canopyRadius: 3.1 },
  { lon: 77.6265, lat: 12.9845, height: 7.3, canopyRadius: 2.8 },
  { lon: 77.6275, lat: 12.9830, height: 7.6, canopyRadius: 2.9 },

  // Lalbagh Botanical Garden grand canopy trees
  { lon: 77.5840, lat: 12.9500, height: 9.0, canopyRadius: 3.8 },
  { lon: 77.5855, lat: 12.9515, height: 9.5, canopyRadius: 4.0 },
  { lon: 77.5870, lat: 12.9525, height: 8.8, canopyRadius: 3.6 },
  { lon: 77.5885, lat: 12.9535, height: 9.2, canopyRadius: 3.9 },
  { lon: 77.5900, lat: 12.9510, height: 8.6, canopyRadius: 3.5 }
];
