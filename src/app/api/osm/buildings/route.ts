import { NextRequest, NextResponse } from "next/server";
import { UrbanBuildingMesh } from "@/utils/urban-3d-exporter";

/**
 * Server-side route to fetch and parse real OpenStreetMap buildings within a bounding box.
 * Bypasses CORS and client firewall restrictions by querying api.openstreetmap.org directly.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const south = parseFloat(searchParams.get("south") || "");
  const west = parseFloat(searchParams.get("west") || "");
  const north = parseFloat(searchParams.get("north") || "");
  const east = parseFloat(searchParams.get("east") || "");

  if (isNaN(south) || isNaN(west) || isNaN(north) || isNaN(east)) {
    return NextResponse.json({ error: "Invalid bounding box parameters" }, { status: 400 });
  }

  // Constrain bbox size to avoid oversized requests (max 0.025 degrees ~ 2.8 km)
  const dLat = Math.min(Math.abs(north - south), 0.025);
  const dLon = Math.min(Math.abs(east - west), 0.025);
  const cLat = (south + north) / 2;
  const cLon = (west + east) / 2;

  const bbox = `${(cLon - dLon / 2).toFixed(5)},${(cLat - dLat / 2).toFixed(5)},${(cLon + dLon / 2).toFixed(5)},${(cLat + dLat / 2).toFixed(5)}`;
  const osmUrl = `https://api.openstreetmap.org/api/0.6/map?bbox=${bbox}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);

    const res = await fetch(osmUrl, {
      headers: {
        "User-Agent": "Bengaluru3DDigitalTwin/1.0 (Urban Architecture & GIS Platform)"
      },
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({ buildings: [], error: `OSM upstream returned status ${res.status}` }, { status: 200 });
    }

    const xml = await res.text();
    const buildings = parseOSMXmlToMeshes(xml);

    return NextResponse.json({
      success: true,
      count: buildings.length,
      buildings
    });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      count: 0,
      buildings: [],
      error: err?.message || "Failed fetching from OSM"
    });
  }
}

/**
 * High-performance regex parser for OpenStreetMap XML
 */
function parseOSMXmlToMeshes(xml: string): UrbanBuildingMesh[] {
  const nodeMap = new Map<string, [number, number]>();
  const nodeRegex = /<node id="(\d+)"[^>]*lat="([0-9.-]+)"[^>]*lon="([0-9.-]+)"/g;
  let m: RegExpExecArray | null;

  while ((m = nodeRegex.exec(xml)) !== null) {
    nodeMap.set(m[1], [parseFloat(m[3]), parseFloat(m[2])]);
  }

  const wayRegex = /<way id="(\d+)"[\s\S]*?<\/way>/g;
  const meshes: UrbanBuildingMesh[] = [];

  while ((m = wayRegex.exec(xml)) !== null) {
    const wayXml = m[0];
    if (!wayXml.includes('k="building"')) continue;

    const ndRegex = /<nd ref="(\d+)"/g;
    const coords: [number, number][] = [];
    let ndM: RegExpExecArray | null;
    while ((ndM = ndRegex.exec(wayXml)) !== null) {
      const pt = nodeMap.get(ndM[1]);
      if (pt) coords.push(pt);
    }

    if (coords.length < 3) continue;

    // Remove closing duplicate point if present
    if (
      coords.length >= 4 &&
      Math.abs(coords[0][0] - coords[coords.length - 1][0]) < 1e-7 &&
      Math.abs(coords[0][1] - coords[coords.length - 1][1]) < 1e-7
    ) {
      coords.pop();
    }

    // Determine height
    let height = 12;
    const hM = wayXml.match(/k="height" v="([0-9.]+)"/);
    const lvlM = wayXml.match(/k="building:levels" v="([0-9.]+)"/);
    if (hM) {
      height = parseFloat(hM[1]);
    } else if (lvlM) {
      height = parseFloat(lvlM[1]) * 3.4;
    } else {
      const idNum = parseInt(m[1], 10) || 1;
      height = 8 + ((idNum % 9) * 3.5); // 8m to 36m organic distribution
    }

    // Determine typology
    let type: UrbanBuildingMesh["type"] = "residential";
    const lower = wayXml.toLowerCase();
    if (
      lower.includes('v="commercial"') ||
      lower.includes('v="office"') ||
      lower.includes('v="retail"') ||
      height >= 38
    ) {
      type = "commercial";
    } else if (
      lower.includes('v="school"') ||
      lower.includes('v="university"') ||
      lower.includes('v="college"') ||
      lower.includes('v="hospital"')
    ) {
      type = "institutional";
    } else if (
      lower.includes('v="civic"') ||
      lower.includes('v="government"') ||
      lower.includes('v="public"')
    ) {
      type = "civic";
    }

    const nameM = wayXml.match(/k="name" v="([^"]+)"/);
    const name = nameM
      ? nameM[1]
      : `${type.charAt(0).toUpperCase() + type.slice(1)} Structure (${height.toFixed(0)}m)`;

    meshes.push({
      id: `osm-${m[1]}`,
      name,
      type,
      baseHeight: 0,
      height: Math.min(Math.max(height, 4), 160),
      coordinates: coords
    });
  }

  return meshes;
}
