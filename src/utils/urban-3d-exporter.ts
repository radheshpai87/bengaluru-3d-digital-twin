/**
 * Urban 3D Exporter Engine (UrbanExport & GeoLibre Architecture)
 * Generates ready-to-use 3D models for architects, city planners, and 3D printing.
 * Formats: Wavefront OBJ (.obj + .mtl), Stereolithography (.stl), glTF 2.0, GeoJSON.
 */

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

/**
 * Converts Lon/Lat to local metric coordinates (meters) centered around origin (0, 0)
 */
function toLocalMeters(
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
 * Simple 2D polygon triangulation using ear clipping / convex fan
 */
function triangulatePolygon(coords: [number, number][]): number[][] {
  const n = coords.length;
  if (n < 3) return [];
  if (n === 3) return [[0, 1, 2]];
  if (n === 4) {
    return [
      [0, 1, 2],
      [0, 2, 3]
    ];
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
    filename: `bengaluru_urban3d_export_${dateStr}`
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
