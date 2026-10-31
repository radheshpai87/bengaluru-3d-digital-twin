/**
 * Urban 3D Exporter Engine (UrbanExport & GeoLibre Architecture)
 * Generates ready-to-use 3D models for architects, city planners, and 3D printing.
 * Formats: Wavefront OBJ (.obj + .mtl), Stereolithography (.stl), glTF 2.0, GeoJSON.
 */

import earcut from "earcut";

export interface UrbanBuildingMesh {
  id: string;
  name: string;
  type: "residential" | "commercial" | "institutional" | "civic" | "proposed" | "infrastructure";
  baseHeight: number;
  height: number;
  coordinates: [number, number][]; // [lon, lat]
}

export interface UrbanTreeItem {
  id: string;
  lon: number;
  lat: number;
  canopyRadius: number;
  height: number;
}

export interface UrbanExportScene {
  center: [number, number]; // [lon, lat]
  buildings: UrbanBuildingMesh[];
  trees?: UrbanTreeItem[];
  proposedBuilding?: {
    name: string;
    storeys: number;
    height: number;
    coordinates: [number, number][];
  };
}

export const BENGALURU_GLOBAL_ORIGIN: [number, number] = [77.5907, 12.9797]; // Vidhana Soudha City Center [lon, lat]

export const BENGALURU_METROPOLITAN_BOUNDS = {
  west: 77.460,
  east: 77.780,
  south: 12.825,
  north: 13.140,
  areaSqKm: 709.0
};

export function isWithinBengaluruBounds(lon: number, lat: number): boolean {
  return (
    lon >= BENGALURU_METROPOLITAN_BOUNDS.west &&
    lon <= BENGALURU_METROPOLITAN_BOUNDS.east &&
    lat >= BENGALURU_METROPOLITAN_BOUNDS.south &&
    lat <= BENGALURU_METROPOLITAN_BOUNDS.north
  );
}

/**
 * Converts Lon/Lat to local metric coordinates (meters) centered around origin (0, 0)
 * Uses conformal Local Tangent Plane (DLTP) projection
 */
export function toLocalMeters(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number
): [number, number] {
  const latRad = (centerLat * Math.PI) / 180;
  // 1 deg lat ~= 111,320m, 1 deg lon ~= 111,320m * cos(lat)
  const x = (lon - centerLon) * (111320 * Math.cos(latRad));
  const y = (lat - centerLat) * 110574;
  return [Number(x.toFixed(2)), Number(y.toFixed(2))];
}

/**
 * Inverse conversion from local metric coordinates (meters) back to geographic WGS84 [lon, lat]
 */
export function toGeographicCoords(
  x: number,
  y: number,
  centerLon: number,
  centerLat: number
): [number, number] {
  const latRad = (centerLat * Math.PI) / 180;
  const lon = centerLon + x / (111320 * Math.cos(latRad));
  const lat = centerLat + y / 110574;
  return [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
}

/**
 * Robust 2D polygon triangulation using earcut with convex fan fallback
 */
function triangulatePolygon(coords: [number, number][]): number[][] {
  const n = coords.length;
  if (n < 3) return [];
  if (n === 3) return [[0, 1, 2]];
  try {
    const flat: number[] = [];
    for (const [x, y] of coords) {
      flat.push(x, y);
    }
    const indices = earcut(flat, undefined, 2);
    if (indices.length >= 3) {
      const triangles: number[][] = [];
      for (let i = 0; i < indices.length; i += 3) {
        triangles.push([indices[i], indices[i + 1], indices[i + 2]]);
      }
      return triangles;
    }
  } catch {
    // Fall back to fan below
  }

  // Convex fan fallback
  const triangles: number[][] = [];
  for (let i = 1; i < n - 1; i++) {
    triangles.push([0, i, i + 1]);
  }
  return triangles;
}

/**
 * 1. Export Scene to Wavefront OBJ format (.obj + .mtl)
 * Compatible with Rhino, AutoCAD, Blender, SketchUp, 3ds Max, Revit.
 */
export function generateWavefrontOBJ(scene: UrbanExportScene): {
  objContent: string;
  mtlContent: string;
  filename: string;
} {
  const { center, buildings, proposedBuilding } = scene;
  const [centerLon, centerLat] = center;

  let obj = `# Urban:EXPORT 3D City Model (Bengaluru 3D Digital Twin)\n`;
  obj += `# Generated at: ${new Date().toISOString()}\n`;
  obj += `# Center Coordinates: Lat ${centerLat.toFixed(5)}, Lon ${centerLon.toFixed(5)}\n`;
  obj += `mtllib bengaluru_urban_materials.mtl\n\n`;

  let vertexIndex = 1;

  // Helper to add a 3D extruded prism (building)
  const appendBuildingOBJ = (
    name: string,
    coords: [number, number][],
    baseH: number,
    topH: number,
    materialName: string
  ) => {
    // Strip closing loop point if duplicate
    const cleanCoords = [...coords];
    if (
      cleanCoords.length > 2 &&
      cleanCoords[0][0] === cleanCoords[cleanCoords.length - 1][0] &&
      cleanCoords[0][1] === cleanCoords[cleanCoords.length - 1][1]
    ) {
      cleanCoords.pop();
    }

    const n = cleanCoords.length;
    if (n < 3) return;

    obj += `o ${name.replace(/\s+/g, "_")}\n`;
    obj += `usemtl ${materialName}\n`;

    const startV = vertexIndex;
    const local2D = cleanCoords.map(([lon, lat]) => toLocalMeters(lon, lat, centerLon, centerLat));

    // Base vertices (Z = baseH)
    for (let i = 0; i < n; i++) {
      obj += `v ${local2D[i][0]} ${local2D[i][1]} ${baseH.toFixed(2)}\n`;
    }
    // Roof vertices (Z = topH)
    for (let i = 0; i < n; i++) {
      obj += `v ${local2D[i][0]} ${local2D[i][1]} ${topH.toFixed(2)}\n`;
    }
    vertexIndex += n * 2;

    // Wall faces (quads as 2 triangles each)
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const b1 = startV + i;
      const b2 = startV + next;
      const r1 = startV + n + i;
      const r2 = startV + n + next;
      obj += `f ${b1} ${b2} ${r2}\n`;
      obj += `f ${b1} ${r2} ${r1}\n`;
    }

    // Roof faces (triangulated)
    const triangles = triangulatePolygon(local2D);
    for (const [t0, t1, t2] of triangles) {
      obj += `f ${startV + n + t0} ${startV + n + t1} ${startV + n + t2}\n`;
    }
    obj += `\n`;
  };

  // 1. Export all context buildings
  for (const b of buildings) {
    let mat = "Facade_Clay";
    if (b.type === "residential") mat = "Residential_Blue";
    else if (b.type === "commercial") mat = "Commercial_Amber";
    else if (b.type === "institutional") mat = "Institutional_Violet";
    else if (b.type === "civic") mat = "Civic_Rose";

    appendBuildingOBJ(b.name, b.coordinates, b.baseHeight, b.baseHeight + b.height, mat);
  }

  // 2. Export Proposed Architectural Building (if present)
  if (proposedBuilding) {
    appendBuildingOBJ(
      `Proposed_${proposedBuilding.name}`,
      proposedBuilding.coordinates,
      0,
      proposedBuilding.height,
      "Proposed_Hologram_Gold"
    );
  }

  // Material Library (.mtl)
  let mtl = `# Urban:EXPORT Material Library\n\n`;
  mtl += `newmtl Facade_Clay\nKd 0.92 0.93 0.95\nKa 0.25 0.25 0.25\nKs 0.1 0.1 0.1\nNs 10.0\n\n`;
  mtl += `newmtl Roof_Slate\nKd 0.26 0.28 0.32\nKa 0.1 0.1 0.1\nKs 0.05 0.05 0.05\nNs 5.0\n\n`;
  mtl += `newmtl Residential_Blue\nKd 0.60 0.75 0.98\nKa 0.2 0.2 0.2\nKs 0.15 0.15 0.15\nNs 15.0\n\n`;
  mtl += `newmtl Commercial_Amber\nKd 0.98 0.76 0.25\nKa 0.2 0.2 0.2\nKs 0.2 0.2 0.2\nNs 20.0\n\n`;
  mtl += `newmtl Institutional_Violet\nKd 0.72 0.62 0.95\nKa 0.2 0.2 0.2\nKs 0.1 0.1 0.1\nNs 10.0\n\n`;
  mtl += `newmtl Civic_Rose\nKd 0.95 0.55 0.65\nKa 0.2 0.2 0.2\nKs 0.1 0.1 0.1\nNs 10.0\n\n`;
  mtl += `newmtl Proposed_Hologram_Gold\nKd 0.98 0.65 0.12\nKa 0.4 0.3 0.1\nKs 0.5 0.4 0.2\nNs 30.0\nd 0.85\n\n`;
  mtl += `newmtl Vegetation_Green\nKd 0.22 0.68 0.38\nKa 0.2 0.3 0.2\nKs 0.05 0.05 0.05\nNs 5.0\n\n`;

  const dateStr = new Date().toISOString().slice(0, 10);
  return {
    objContent: obj,
    mtlContent: mtl,
    filename: `bengaluru_urban3d_export_${dateStr}.obj`
  };
}

/**
 * 2. Export Scene to Stereolithography (STL) format
 * Watertight 3D mesh ready for 3D Printing (Cura, Bambu Studio, PrusaSlicer).
 */
export function generatePrintableSTL(scene: UrbanExportScene): {
  stlContent: string;
  filename: string;
} {
  const { center, buildings, proposedBuilding } = scene;
  const [centerLon, centerLat] = center;

  let stl = `solid bengaluru_urban_twin\n`;

  const addFacet = (
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number]
  ) => {
    // Calculate normal vector (cross product)
    const ax = p2[0] - p1[0];
    const ay = p2[1] - p1[1];
    const az = p2[2] - p1[2];

    const bx = p3[0] - p1[0];
    const by = p3[1] - p1[1];
    const bz = p3[2] - p1[2];

    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;

    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1.0;
    nx /= len;
    ny /= len;
    nz /= len;

    stl += `  facet normal ${nx.toFixed(4)} ${ny.toFixed(4)} ${nz.toFixed(4)}\n`;
    stl += `    outer loop\n`;
    stl += `      vertex ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} ${p1[2].toFixed(2)}\n`;
    stl += `      vertex ${p2[0].toFixed(2)} ${p2[1].toFixed(2)} ${p2[2].toFixed(2)}\n`;
    stl += `      vertex ${p3[0].toFixed(2)} ${p3[1].toFixed(2)} ${p3[2].toFixed(2)}\n`;
    stl += `    endloop\n`;
    stl += `  endfacet\n`;
  };

  const appendBuildingSTL = (
    coords: [number, number][],
    baseH: number,
    topH: number
  ) => {
    const cleanCoords = [...coords];
    if (
      cleanCoords.length > 2 &&
      cleanCoords[0][0] === cleanCoords[cleanCoords.length - 1][0] &&
      cleanCoords[0][1] === cleanCoords[cleanCoords.length - 1][1]
    ) {
      cleanCoords.pop();
    }

    const n = cleanCoords.length;
    if (n < 3) return;

    const local2D = cleanCoords.map(([lon, lat]) => toLocalMeters(lon, lat, centerLon, centerLat));

    // Walls
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const b1: [number, number, number] = [local2D[i][0], local2D[i][1], baseH];
      const b2: [number, number, number] = [local2D[next][0], local2D[next][1], baseH];
      const r1: [number, number, number] = [local2D[i][0], local2D[i][1], topH];
      const r2: [number, number, number] = [local2D[next][0], local2D[next][1], topH];

      addFacet(b1, b2, r2);
      addFacet(b1, r2, r1);
    }

    // Roof
    const triangles = triangulatePolygon(local2D);
    for (const [t0, t1, t2] of triangles) {
      const r0: [number, number, number] = [local2D[t0][0], local2D[t0][1], topH];
      const r1: [number, number, number] = [local2D[t1][0], local2D[t1][1], topH];
      const r2: [number, number, number] = [local2D[t2][0], local2D[t2][1], topH];
      addFacet(r0, r1, r2);
    }

    // Base (inverted normal)
    for (const [t0, t1, t2] of triangles) {
      const b0: [number, number, number] = [local2D[t0][0], local2D[t0][1], baseH];
      const b1: [number, number, number] = [local2D[t1][0], local2D[t1][1], baseH];
      const b2: [number, number, number] = [local2D[t2][0], local2D[t2][1], baseH];
      addFacet(b0, b2, b1);
    }
  };

  for (const b of buildings) {
    appendBuildingSTL(b.coordinates, b.baseHeight, b.baseHeight + b.height);
  }

  if (proposedBuilding) {
    appendBuildingSTL(proposedBuilding.coordinates, 0, proposedBuilding.height);
  }

  stl += `endsolid bengaluru_urban_twin\n`;

  const dateStr = new Date().toISOString().slice(0, 10);
  return {
    stlContent: stl,
    filename: `bengaluru_3dprint_${dateStr}.stl`
  };
}

/**
 * 3. Export Scene to GIS GeoJSON format (with 3D building height properties)
 */
export function generateUrbanGeoJSON(scene: UrbanExportScene): {
  geojsonContent: string;
  filename: string;
} {
  const features = scene.buildings.map((b) => ({
    type: "Feature",
    properties: {
      id: b.id,
      name: b.name,
      typology: b.type,
      height_m: b.height,
      base_elevation_m: b.baseHeight,
      levels: Math.max(1, Math.round(b.height / 3.2))
    },
    geometry: {
      type: "Polygon",
      coordinates: [b.coordinates]
    }
  }));

  if (scene.proposedBuilding) {
    features.push({
      type: "Feature",
      properties: {
        id: "proposed-plot-building",
        name: scene.proposedBuilding.name,
        typology: "proposed",
        height_m: scene.proposedBuilding.height,
        base_elevation_m: 0,
        levels: scene.proposedBuilding.storeys
      },
      geometry: {
        type: "Polygon",
        coordinates: [scene.proposedBuilding.coordinates]
      }
    });
  }

  const fc = {
    type: "FeatureCollection",
    properties: {
      generator: "Bengaluru 3D Digital Twin - UrbanExport & GeoLibre Engine",
      exportedAt: new Date().toISOString(),
      center: scene.center
    },
    features
  };

  const dateStr = new Date().toISOString().slice(0, 10);
  return {
    geojsonContent: JSON.stringify(fc, null, 2),
    filename: `bengaluru_urban_cadastral_${dateStr}.geojson`
  };
}

/**
 * 4. Export Scene to AutoCAD DXF R12 Format (.dxf)
 * Compatible with all versions of AutoCAD, Civil 3D, and QGIS
 */
export function generateAutoCADDXF(scene: UrbanExportScene): {
  dxfContent: string;
  filename: string;
} {
  const { center, buildings, proposedBuilding } = scene;
  const [centerLon, centerLat] = center;

  const lines: string[] = [];
  const w = (code: number, val: string | number) => {
    lines.push(code.toString(), val.toString());
  };

  // Header section
  w(0, "SECTION");
  w(2, "HEADER");
  w(9, "$ACADVER");
  w(1, "AC1009");
  w(9, "$INSBASE");
  w(10, 0); w(20, 0); w(30, 0);
  w(9, "$EXTMIN");
  w(10, -500); w(20, -500); w(30, 0);
  w(9, "$EXTMAX");
  w(10, 500); w(20, 500); w(30, 150);
  w(0, "ENDSEC");

  // Tables section
  w(0, "SECTION");
  w(2, "TABLES");
  w(0, "TABLE");
  w(2, "LAYER");
  w(70, 6);

  const layers = [
    { name: "BUILDINGS_RESIDENTIAL", aci: 43 },
    { name: "BUILDINGS_COMMERCIAL", aci: 42 },
    { name: "BUILDINGS_PUBLIC", aci: 151 },
    { name: "ROADS", aci: 30 },
    { name: "WATER", aci: 150 },
    { name: "TREES", aci: 94 }
  ];

  for (const l of layers) {
    w(0, "LAYER");
    w(2, l.name);
    w(70, 0);
    w(62, l.aci);
    w(6, "CONTINUOUS");
  }
  w(0, "ENDTAB");
  w(0, "ENDSEC");

  // Entities section
  w(0, "SECTION");
  w(2, "ENTITIES");

  const allBuildings = [...buildings];
  if (proposedBuilding) {
    allBuildings.push({
      id: "proposed",
      name: proposedBuilding.name,
      type: "proposed",
      baseHeight: 0,
      height: proposedBuilding.height,
      coordinates: proposedBuilding.coordinates
    });
  }

  for (const b of allBuildings) {
    const layer = b.type === "commercial"
      ? "BUILDINGS_COMMERCIAL"
      : b.type === "civic" || b.type === "institutional"
      ? "BUILDINGS_PUBLIC"
      : "BUILDINGS_RESIDENTIAL";

    const localPts = b.coordinates.map(([lon, lat]) =>
      toLocalMeters(lon, lat, centerLon, centerLat)
    );

    // 3D Polyline Base
    w(0, "POLYLINE");
    w(8, layer);
    w(66, 1);
    w(10, 0); w(20, 0); w(30, 0);
    w(70, 9); // Closed 3D polyline
    for (const [x, y] of localPts) {
      w(0, "VERTEX");
      w(8, layer);
      w(10, x); w(20, y); w(30, b.baseHeight);
      w(70, 32);
    }
    w(0, "SEQEND");
    w(8, layer);

    // 3D Polyline Roof
    w(0, "POLYLINE");
    w(8, layer);
    w(66, 1);
    w(10, 0); w(20, 0); w(30, 0);
    w(70, 9);
    for (const [x, y] of localPts) {
      w(0, "VERTEX");
      w(8, layer);
      w(10, x); w(20, y); w(30, b.baseHeight + b.height);
      w(70, 32);
    }
    w(0, "SEQEND");
    w(8, layer);

    // 3DFACE Solid Wall Quads
    for (let i = 0; i < localPts.length; i++) {
      const next = (i + 1) % localPts.length;
      const p1 = localPts[i];
      const p2 = localPts[next];
      w(0, "3DFACE");
      w(8, layer);
      w(10, p1[0]); w(20, p1[1]); w(30, b.baseHeight);
      w(11, p2[0]); w(21, p2[1]); w(31, b.baseHeight);
      w(12, p2[0]); w(22, p2[1]); w(32, b.baseHeight + b.height);
      w(13, p1[0]); w(23, p1[1]); w(33, b.baseHeight + b.height);
    }
  }

  // 3D Trees as POINT entities
  if (scene.trees) {
    for (const tree of scene.trees) {
      const [tx, ty] = toLocalMeters(tree.lon, tree.lat, centerLon, centerLat);
      w(0, "POINT");
      w(8, "TREES");
      w(10, tx); w(20, ty); w(30, tree.height || 6.5);
    }
  }

  w(0, "ENDSEC");
  w(0, "EOF");

  const dateStr = new Date().toISOString().slice(0, 10);
  return {
    dxfContent: lines.join("\n"),
    filename: `bengaluru_urban_cadastral_${dateStr}.dxf`
  };
}

/**
 * 5. Export Scene to Illustrator Vector Map (.svg)
 */
export function generateIllustratorSVG(scene: UrbanExportScene): {
  svgContent: string;
  filename: string;
} {
  const { center, buildings, proposedBuilding, trees } = scene;
  const [centerLon, centerLat] = center;

  const width = 1200;
  const height = 1200;
  const scale = 1.1; // 1m ~= 1.1px
  const cx = width / 2;
  const cy = height / 2;

  let svg = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  svg += `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n`;
  svg += `  <rect width="100%" height="100%" fill="#f4f4f6" />\n`;

  // Grid lines
  svg += `  <g id="grid" stroke="#e4e4e7" stroke-width="0.8">\n`;
  for (let x = 0; x <= width; x += 100) {
    svg += `    <line x1="${x}" y1="0" x2="${x}" y2="${height}" />\n`;
  }
  for (let y = 0; y <= height; y += 100) {
    svg += `    <line x1="0" y1="${y}" x2="${width}" y2="${y}" />\n`;
  }
  svg += `  </g>\n`;

  // Buildings layer
  svg += `  <g id="buildings" stroke="#27272a" stroke-width="1.2" stroke-linejoin="round">\n`;
  const allB = [...buildings];
  if (proposedBuilding) {
    allB.push({
      id: "proposed",
      name: proposedBuilding.name,
      type: "proposed",
      baseHeight: 0,
      height: proposedBuilding.height,
      coordinates: proposedBuilding.coordinates
    });
  }

  for (const b of allB) {
    const pts = b.coordinates.map(([lon, lat]) => {
      const [mx, my] = toLocalMeters(lon, lat, centerLon, centerLat);
      return `${(cx + mx * scale).toFixed(1)},${(cy - my * scale).toFixed(1)}`;
    });
    const fillColor = b.type === "commercial"
      ? "#fef3c7"
      : b.type === "proposed"
      ? "#fcd34d"
      : b.type === "civic" || b.type === "institutional"
      ? "#ede9fe"
      : "#ffffff";

    svg += `    <polygon points="${pts.join(" ")}" fill="${fillColor}" />\n`;
  }
  svg += `  </g>\n`;

  // Trees layer
  if (trees && trees.length > 0) {
    svg += `  <g id="trees" fill="#22c55e" stroke="#15803d" stroke-width="0.8">\n`;
    for (const t of trees) {
      const [mx, my] = toLocalMeters(t.lon, t.lat, centerLon, centerLat);
      const px = (cx + mx * scale).toFixed(1);
      const py = (cy - my * scale).toFixed(1);
      svg += `    <circle cx="${px}" cy="${py}" r="${(t.canopyRadius * scale).toFixed(1)}" />\n`;
    }
    svg += `  </g>\n`;
  }

  // Scale bar and Legend
  svg += `  <g id="legend" font-family="system-ui, sans-serif" font-size="12" fill="#18181b">\n`;
  svg += `    <text x="32" y="45" font-weight="bold" font-size="16">urban:EXPORT — Bengaluru Vector Map</text>\n`;
  svg += `    <text x="32" y="68" fill="#71717a">Lat ${centerLat.toFixed(5)}, Lon ${centerLon.toFixed(5)} · 1000m × 1000m Area</text>\n`;
  svg += `    <line x1="32" y1="${height - 40}" x2="${32 + 100 * scale}" y2="${height - 40}" stroke="#18181b" stroke-width="3" />\n`;
  svg += `    <text x="32" y="${height - 22}">100 Meters</text>\n`;
  svg += `  </g>\n`;

  svg += `</svg>`;

  const dateStr = new Date().toISOString().slice(0, 10);
  return {
    svgContent: svg,
    filename: `bengaluru_vector_plan_${dateStr}.svg`
  };
}

/**
 * 6. Export Scene to SketchUp COLLADA DAE (.dae) with standard geometry meshes
 */
export function generateSketchUpDAE(scene: UrbanExportScene): {
  daeContent: string;
  filename: string;
} {
  const { center, buildings, proposedBuilding } = scene;
  const [centerLon, centerLat] = center;

  const allBuildings = [...buildings];
  if (proposedBuilding) {
    allBuildings.push({
      id: "proposed",
      name: proposedBuilding.name,
      type: "proposed",
      baseHeight: 0,
      height: proposedBuilding.height,
      coordinates: proposedBuilding.coordinates
    });
  }

  const positions: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  for (const b of allBuildings) {
    const local = b.coordinates.map(([lon, lat]) => toLocalMeters(lon, lat, centerLon, centerLat));
    const n = local.length;
    if (n < 3) continue;

    const baseZ = b.baseHeight;
    const topZ = b.baseHeight + b.height;

    for (const [x, y] of local) {
      positions.push(x, y, baseZ);
    }
    for (const [x, y] of local) {
      positions.push(x, y, topZ);
    }

    // Wall quads as triangles
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      indices.push(vOffset + i, vOffset + next, vOffset + n + next);
      indices.push(vOffset + i, vOffset + n + next, vOffset + n + i);
    }

    // Roof triangles
    const roofTris = triangulatePolygon(local);
    for (const [t0, t1, t2] of roofTris) {
      indices.push(vOffset + n + t0, vOffset + n + t1, vOffset + n + t2);
    }

    vOffset += n * 2;
  }

  const posCount = positions.length / 3;
  const triCount = indices.length / 3;

  const dae = `<?xml version="1.0" encoding="utf-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset>
    <contributor>
      <author>Bengaluru 3D Digital Twin</author>
      <authoring_tool>UrbanExport &amp; GeoLibre Engine</authoring_tool>
    </contributor>
    <created>${new Date().toISOString()}</created>
    <unit name="meter" meter="1.0"/>
    <up_axis>Z_UP</up_axis>
  </asset>
  <library_geometries>
    <geometry id="UrbanTwin-mesh" name="UrbanTwin">
      <mesh>
        <source id="UrbanTwin-mesh-positions">
          <float_array id="UrbanTwin-mesh-positions-array" count="${positions.length}">${positions.map((p) => p.toFixed(2)).join(" ")}</float_array>
          <technique_common>
            <accessor source="#UrbanTwin-mesh-positions-array" count="${posCount}" stride="3">
              <param name="X" type="float"/>
              <param name="Y" type="float"/>
              <param name="Z" type="float"/>
            </accessor>
          </technique_common>
        </source>
        <vertices id="UrbanTwin-mesh-vertices">
          <input semantic="POSITION" source="#UrbanTwin-mesh-positions"/>
        </vertices>
        <polylist count="${triCount}">
          <input semantic="VERTEX" source="#UrbanTwin-mesh-vertices" offset="0"/>
          <vcount>${Array(triCount).fill(3).join(" ")}</vcount>
          <p>${indices.join(" ")}</p>
        </polylist>
      </mesh>
    </geometry>
  </library_geometries>
  <library_visual_scenes>
    <visual_scene id="Scene" name="Scene">
      <node id="UrbanTwin" name="UrbanTwin">
        <instance_geometry url="#UrbanTwin-mesh"/>
      </node>
    </visual_scene>
  </library_visual_scenes>
  <scene>
    <instance_visual_scene url="#Scene"/>
  </scene>
</COLLADA>`;

  const dateStr = new Date().toISOString().slice(0, 10);
  return {
    daeContent: dae,
    filename: `bengaluru_sketchup_${dateStr}.dae`
  };
}

/**
 * Browser file download helper
 */
export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
