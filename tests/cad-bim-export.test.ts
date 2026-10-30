import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  generateAutoCADDXF,
  generateWavefrontOBJ,
  generatePrintableSTL,
  generateIllustratorSVG,
  generateSketchUpDAE,
  UrbanExportScene
} from "../src/utils/urban-3d-exporter";

describe("CAD/BIM Export Engine Audit (DXF, OBJ, STL, SVG, DAE)", () => {
  const sampleScene: UrbanExportScene = {
    center: [77.5946, 12.9716],
    buildings: [
      {
        id: "bldg-1",
        name: "Commercial Tech Block A",
        type: "commercial",
        baseHeight: 0,
        height: 24.5,
        coordinates: [
          [77.5940, 12.9710],
          [77.5950, 12.9710],
          [77.5950, 12.9720],
          [77.5940, 12.9720]
        ]
      },
      {
        id: "bldg-2",
        name: "Residential Tower B",
        type: "residential",
        baseHeight: 0,
        height: 38.0,
        coordinates: [
          [77.5955, 12.9715],
          [77.5965, 12.9715],
          [77.5965, 12.9725],
          [77.5955, 12.9725]
        ]
      }
    ],
    proposedBuilding: {
      name: "Proposed G+4 Office",
      storeys: 4,
      height: 14.0,
      coordinates: [
        [77.5942, 12.9712],
        [77.5948, 12.9712],
        [77.5948, 12.9718],
        [77.5942, 12.9718]
      ]
    }
  };

  it("1. AutoCAD DXF Export (.dxf) - R12 Layers & 3DFACE Entities", () => {
    const res = generateAutoCADDXF(sampleScene);
    assert.ok(res.dxfContent && res.dxfContent.length > 500, "DXF content should be non-empty");
    assert.ok(res.filename.endsWith(".dxf"));

    // Check DXF structure
    assert.ok(res.dxfContent.includes("SECTION"));
    assert.ok(res.dxfContent.includes("HEADER"));
    assert.ok(res.dxfContent.includes("TABLES"));
    assert.ok(res.dxfContent.includes("ENTITIES"));
    assert.ok(res.dxfContent.includes("3DFACE"));
    assert.ok(res.dxfContent.includes("EOF"));
  });

  it("2. Wavefront OBJ Export (.obj + .mtl) - Geometric Vertices & Faces", () => {
    const res = generateWavefrontOBJ(sampleScene);
    assert.ok(res.objContent && res.objContent.length > 500);
    assert.ok(res.mtlContent && res.mtlContent.length > 100);
    assert.ok(res.filename.endsWith(".obj"));

    // Check OBJ structure
    assert.ok(res.objContent.includes("mtllib bengaluru_urban_materials.mtl"));
    assert.ok(res.objContent.includes("v ")); // geometric vertices
    assert.ok(res.objContent.includes("f ")); // polygonal faces
    assert.ok(res.objContent.includes("usemtl")); // materials

    // Check MTL structure
    assert.ok(res.mtlContent.includes("newmtl"));
    assert.ok(res.mtlContent.includes("Kd ")); // diffuse color
  });

  it("3. Printable 3D Stereolithography Export (.stl)", () => {
    const res = generatePrintableSTL(sampleScene);
    assert.ok(res.stlContent && res.stlContent.length > 500);
    assert.ok(res.filename.endsWith(".stl"));

    // Check ASCII STL structure
    assert.ok(res.stlContent.startsWith("solid bengaluru_urban_twin"));
    assert.ok(res.stlContent.includes("facet normal"));
    assert.ok(res.stlContent.includes("outer loop"));
    assert.ok(res.stlContent.includes("vertex "));
    assert.ok(res.stlContent.includes("endloop"));
    assert.ok(res.stlContent.includes("endfacet"));
    assert.ok(res.stlContent.trim().endsWith("endsolid bengaluru_urban_twin"));
  });

  it("4. Illustrator / Vector Drawing SVG Export (.svg)", () => {
    const res = generateIllustratorSVG(sampleScene);
    assert.ok(res.svgContent && res.svgContent.length > 500);
    assert.ok(res.filename.endsWith(".svg"));

    // Check SVG structure
    assert.ok(res.svgContent.includes("<svg "));
    assert.ok(res.svgContent.includes("viewBox="));
    assert.ok(res.svgContent.includes("<polygon points="));
    assert.ok(res.svgContent.includes("</svg>"));
  });

  it("5. SketchUp / BIM COLLADA DAE Export (.dae)", () => {
    const res = generateSketchUpDAE(sampleScene);
    assert.ok(res.daeContent && res.daeContent.length > 500);
    assert.ok(res.filename.endsWith(".dae"));

    // Check COLLADA DAE structure
    assert.ok(res.daeContent.includes("<COLLADA"));
    assert.ok(res.daeContent.includes("<library_geometries>"));
    assert.ok(res.daeContent.includes("<library_visual_scenes>"));
    assert.ok(res.daeContent.includes("<mesh>"));
    assert.ok(res.daeContent.includes("<polylist"));
    assert.ok(res.daeContent.includes("</COLLADA>"));
  });
});
