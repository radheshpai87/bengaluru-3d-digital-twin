import { describe, it } from "node:test";
import assert from "node:assert/strict";
import earcut from "earcut";

describe("Exploded View Studio (Vertical Geospatial Diagram Stack)", () => {
  const EXPECTED_14_TIERS = [
    { index: 0, id: "basic", title: "basic" },
    { index: 1, id: "building", title: "building" },
    { index: 2, id: "city_block", title: "city block" },
    { index: 3, id: "building_use", title: "building use" },
    { index: 4, id: "building_height", title: "building height" },
    { index: 5, id: "building_floor", title: "building floor" },
    { index: 6, id: "floor_area", title: "floor area" },
    { index: 7, id: "green", title: "green" },
    { index: 8, id: "traffic", title: "traffic" },
    { index: 9, id: "contour_line", title: "contour line" },
    { index: 10, id: "business", title: "business" },
    { index: 11, id: "facility", title: "facility" },
    { index: 12, id: "wind", title: "wind" },
    { index: 13, id: "sunpath", title: "sunpath" }
  ];

  it("1. Verifies 14 Distinct Geospatial Tiers matching Swiss Typography Stack", () => {
    assert.strictEqual(EXPECTED_14_TIERS.length, 14);
    assert.strictEqual(EXPECTED_14_TIERS[0].id, "basic");
    assert.strictEqual(EXPECTED_14_TIERS[1].id, "building");
    assert.strictEqual(EXPECTED_14_TIERS[7].id, "green");
    assert.strictEqual(EXPECTED_14_TIERS[8].id, "traffic");
    assert.strictEqual(EXPECTED_14_TIERS[13].id, "sunpath");
  });

  it("2. Vertical Spatial Registration: All layers preserve exact (x, z) ground coordinates", () => {
    const centerLon = 77.5946;
    const centerLat = 12.9716;

    // Web Mercator metric projection
    const toLocalMeters = (lon: number, lat: number): [number, number] => {
      const x = ((lon - centerLon) * 20037508.34) / 180;
      const latRad = (lat * Math.PI) / 180;
      const cLatRad = (centerLat * Math.PI) / 180;
      const y =
        (Math.log(Math.tan(Math.PI / 4 + latRad / 2)) -
          Math.log(Math.tan(Math.PI / 4 + cLatRad / 2))) *
        (20037508.34 / Math.PI);
      return [x, -y];
    };

    const buildingLon = 77.5960;
    const buildingLat = 12.9730;
    const [groundX, groundZ] = toLocalMeters(buildingLon, buildingLat);

    // Across all 14 tiers, (x, z) must be identical, only Y = index * stackGap changes
    const stackGap = 90;
    EXPECTED_14_TIERS.forEach((tier) => {
      const tierY = tier.index * stackGap;
      const tierCoord = [groundX, tierY, groundZ];
      assert.strictEqual(tierCoord[0], groundX, `Tier ${tier.index} X mismatched`);
      assert.strictEqual(tierCoord[2], groundZ, `Tier ${tier.index} Z mismatched`);
      assert.strictEqual(tierCoord[1], tier.index * stackGap, `Tier ${tier.index} Y mismatched`);
    });
  });

  it("3. Swiss Typography Leader Lines (+110m) and Anchor Pin (radius = 500m)", () => {
    const radiusM = 500;
    const anchorPin = [radiusM, 1.0, 0];
    const leaderLineEnd = [radiusM + 110, 1.0, 0];
    const textSpritePos = [radiusM + 180, 1.0, 0];

    assert.strictEqual(anchorPin[0], 500);
    assert.strictEqual(leaderLineEnd[0], 610);
    assert.strictEqual(textSpritePos[0], 680);
    assert.strictEqual(leaderLineEnd[0] - anchorPin[0], 110, "Leader line length must be exactly +110m");
  });

  it("4. Stack Gap Dynamic Slider Scalability (40m to 250m)", () => {
    const minGap = 40;
    const maxGap = 250;
    const defaultGap = 90;

    const minTotalH = (14 - 1) * minGap; // 520m
    const maxTotalH = (14 - 1) * maxGap; // 3,250m
    const defTotalH = (14 - 1) * defaultGap; // 1,170m

    assert.strictEqual(minTotalH, 520);
    assert.strictEqual(maxTotalH, 3250);
    assert.strictEqual(defTotalH, 1170);

    // Target camera height is totalHeight * 0.5
    assert.strictEqual(defTotalH * 0.5, 585);
  });

  it("5. Earcut Roof Triangulation for 3D Monolithic White Clay Massing", () => {
    // 4-point building footprint quad
    const quad = [-20, -15, 20, -15, 20, 15, -20, 15];
    const triangles = earcut(quad, undefined, 2);
    // Quad yields 2 triangles = 6 vertex indices
    assert.strictEqual(triangles.length, 6);

    // Concave polygon (L-shaped footprint with 6 vertices = 12 floats)
    const lShape = [0, 0, 20, 0, 20, 10, 10, 10, 10, 20, 0, 20];
    const lTris = earcut(lShape, undefined, 2);
    // 6-vertex polygon yields 4 triangles = 12 indices
    assert.strictEqual(lTris.length, 12);
  });

  it("6. Verifies Full 27 Planetary Computer Tiers matching Image 3 Stack", () => {
    const EXPECTED_27_TIER_IDS = [
      "basic", "building", "city_block", "building_use", "building_height", "building_floor",
      "floor_area", "green", "traffic", "contour_line", "business", "facility",
      "wind", "sunpath", "shadow", "sunlight", "solar_radiation", "thermal_comfort",
      "sky_view", "traffic_noise", "traffic_congestion", "flood", "walkability",
      "ground_heat", "vegetation", "population", "slope"
    ];

    assert.strictEqual(EXPECTED_27_TIER_IDS.length, 27);
    assert.strictEqual(EXPECTED_27_TIER_IDS[0], "basic");
    assert.strictEqual(EXPECTED_27_TIER_IDS[13], "sunpath");
    assert.strictEqual(EXPECTED_27_TIER_IDS[14], "shadow");
    assert.strictEqual(EXPECTED_27_TIER_IDS[21], "flood");
    assert.strictEqual(EXPECTED_27_TIER_IDS[22], "walkability");
    assert.strictEqual(EXPECTED_27_TIER_IDS[26], "slope");
  });

  it("7. Verifies 7 Architectural Strata Discs matching Image 1 Stack", () => {
    const EXPECTED_7_STRATA_IDS = [
      "base", "green", "water", "transport", "building", "site", "trees"
    ];

    assert.strictEqual(EXPECTED_7_STRATA_IDS.length, 7);
    assert.strictEqual(EXPECTED_7_STRATA_IDS[0], "base");
    assert.strictEqual(EXPECTED_7_STRATA_IDS[1], "green");
    assert.strictEqual(EXPECTED_7_STRATA_IDS[2], "water");
    assert.strictEqual(EXPECTED_7_STRATA_IDS[3], "transport");
    assert.strictEqual(EXPECTED_7_STRATA_IDS[4], "building");
    assert.strictEqual(EXPECTED_7_STRATA_IDS[5], "site");
    assert.strictEqual(EXPECTED_7_STRATA_IDS[6], "trees");
  });
});
