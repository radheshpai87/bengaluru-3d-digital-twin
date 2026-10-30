import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  getClippedBuildings,
  createExtrudedBuildingGeometry,
  createFloorSlabsGeometry,
  createHelicalCylindricalCage,
  buildExplodedPlate
} from "../src/utils/ExplodedPlateStackBuilder";
import { CORE_14_TIERS } from "../src/components/ExplodedDiagramStudio";

describe("Exploded Plate Stack Engine: Dynamic Clipping & earcut Triangulation", () => {
  it("1. Verifies 14 Functional Plates matching the reference diagram stack", () => {
    assert.strictEqual(CORE_14_TIERS.length, 14);
    assert.strictEqual(CORE_14_TIERS[0].id, "basic");
    assert.strictEqual(CORE_14_TIERS[1].id, "building");
    assert.strictEqual(CORE_14_TIERS[2].id, "city_block");
    assert.strictEqual(CORE_14_TIERS[3].id, "building_use");
    assert.strictEqual(CORE_14_TIERS[4].id, "building_height");
    assert.strictEqual(CORE_14_TIERS[5].id, "building_floor");
    assert.strictEqual(CORE_14_TIERS[6].id, "floor_area");
    assert.strictEqual(CORE_14_TIERS[7].id, "green");
    assert.strictEqual(CORE_14_TIERS[8].id, "traffic");
    assert.strictEqual(CORE_14_TIERS[9].id, "contour_line");
    assert.strictEqual(CORE_14_TIERS[10].id, "business");
    assert.strictEqual(CORE_14_TIERS[11].id, "facility");
    assert.strictEqual(CORE_14_TIERS[12].id, "wind");
    assert.strictEqual(CORE_14_TIERS[13].id, "sunpath");
  });

  it("2. Verifies dynamic spatial clipping inside site radius in metric space", async () => {
    // High Grounds coordinates: 12.9853, 77.5870, radius 400m
    const clippedData = await getClippedBuildings(12.9853, 77.5870, 400);
    assert.ok(clippedData.buildings.length > 0, "Should extract clipped buildings");

    for (const bldg of clippedData.buildings) {
      assert.ok(bldg.metricCoords.length >= 3, "Building polygon must have at least 3 vertices");
      assert.ok(bldg.height >= 4, "Building height must be >= 4m");
      assert.ok(bldg.floors >= 1, "Building must have >= 1 floor");

      // Verify all building centroids are within circular boundary
      const dist = Math.hypot(bldg.center[0], bldg.center[1]);
      assert.ok(dist <= 400 * 0.96, `Building at ${dist}m must be within 400m radius`);
    }
  });

  it("3. Verifies earcut triangulation & vertical wall quad extrusion for Plate 2", () => {
    // A 20m x 30m rectangular building footprint
    const coords: [number, number][] = [
      [0, 0],
      [20, 0],
      [20, 30],
      [0, 30]
    ];
    const height = 18.0; // 5 storeys

    const geo = createExtrudedBuildingGeometry(coords, height);
    assert.ok(geo.getAttribute("position"), "Must have position attribute");
    assert.ok(geo.getAttribute("normal"), "Must have normal attribute");
    assert.ok(geo.getAttribute("uv"), "Must have uv attribute");

    const posCount = geo.getAttribute("position").count;
    // 2 triangles for roof (6 vertices) + 4 walls * 2 triangles (24 vertices) = 30 vertices
    assert.strictEqual(posCount, 30);
  });

  it("4. Verifies architectural floor slab slicing at 3.4m intervals for Plate 6", () => {
    const coords: [number, number][] = [
      [0, 0],
      [20, 0],
      [20, 30],
      [0, 30]
    ];
    const height = 24.0; // Math.floor(24 / 3.4) = 7 floors
    const slabGeo = createFloorSlabsGeometry(coords, height, 3.4);
    assert.ok(slabGeo.getAttribute("position"));

    const count = slabGeo.getAttribute("position").count;
    // 7 floors * 4 edges * 2 endpoints = 56 points
    assert.strictEqual(count, 7 * 4 * 2);
  });

  it("5. Verifies cylindrical helical wireframe cage generation matching reference image", () => {
    const cage = createHelicalCylindricalCage(500, 1100, true);
    assert.ok(cage instanceof THREE.Group);
    assert.strictEqual(cage.name, "cylindrical-helical-cage");

    // Must have vertical plumb lines, helical spirals, and boundary rims
    assert.ok(cage.children.length >= 20, "Cage must have vertical lines, helices and rims");
  });

  it("6. Verifies procedural construction of all 14 functional plates without throwing", async () => {
    const clippedData = await getClippedBuildings(12.9716, 77.5946, 350);

    for (const tier of CORE_14_TIERS) {
      const tierY = tier.index * 80;
      const plateGroup = buildExplodedPlate(tier.id, tier.index, tierY, clippedData, 350, true);
      assert.ok(plateGroup instanceof THREE.Group);
      assert.strictEqual(plateGroup.name, `tier-${tier.id}`);
      assert.ok(plateGroup.children.length > 0, `Plate ${tier.id} must contain geometries`);
    }
  });
});
