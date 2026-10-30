import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculatePolygonAreaAndLengths,
  createRectangularCorners
} from "../src/utils/land-due-diligence";

describe("Parcel & Geometry Calculations (Shoelace Formula & Perimeters)", () => {
  const BENGALURU_LAT = 12.9716;
  const BENGALURU_LON = 77.5946;

  it("1. Standard 30ft x 40ft Bengaluru Site (1,200 sq ft target)", () => {
    // Generate rectangular plot: 30 ft wide x 40 ft deep
    const corners = createRectangularCorners(BENGALURU_LON, BENGALURU_LAT, 30, 40);
    const result = calculatePolygonAreaAndLengths(corners);

    // Independent reference: 30 * 40 = 1200 sq ft
    // 1200 sq ft * 0.092903 = ~111.48 sq m
    assert.ok(Math.abs(result.areaSqFt - 1200) <= 2, `Area was ${result.areaSqFt}, expected ~1200 sq ft`);
    assert.ok(result.areaSqM >= 110 && result.areaSqM <= 113, `Area sq m was ${result.areaSqM}`);
    
    // Perimeter: 2 * (30 + 40) = 140 ft = ~42.67m
    assert.ok(result.perimeterFt !== undefined);
    assert.ok(Math.abs(result.perimeterFt - 140) <= 2, `Perimeter was ${result.perimeterFt}, expected ~140 ft`);
    assert.strictEqual(result.edgeLengthsM.length, 4);
  });

  it("2. Standard 40ft x 60ft Bengaluru Site (2,400 sq ft target)", () => {
    const corners = createRectangularCorners(BENGALURU_LON, BENGALURU_LAT, 40, 60);
    const result = calculatePolygonAreaAndLengths(corners);

    // Independent reference: 40 * 60 = 2400 sq ft
    assert.ok(Math.abs(result.areaSqFt - 2400) <= 3, `Area was ${result.areaSqFt}, expected ~2400 sq ft`);
    // Perimeter: 2 * (40 + 60) = 200 ft = ~60.96m
    assert.ok(Math.abs(result.perimeterFt - 200) <= 3, `Perimeter was ${result.perimeterFt}, expected ~200 ft`);
  });

  it("3. Standard 50ft x 80ft Corner Plot (4,000 sq ft target)", () => {
    const corners = createRectangularCorners(BENGALURU_LON, BENGALURU_LAT, 50, 80);
    const result = calculatePolygonAreaAndLengths(corners);

    assert.ok(Math.abs(result.areaSqFt - 4000) <= 5, `Area was ${result.areaSqFt}, expected ~4000 sq ft`);
    assert.ok(Math.abs(result.perimeterFt - 260) <= 3, `Perimeter was ${result.perimeterFt}, expected ~260 ft`);
  });

  it("4. Irregular L-Shaped Polygon with 6 Vertices", () => {
    // 20m x 20m block minus a 10m x 10m corner = 400 - 100 = 300 sq m
    const c0 = [BENGALURU_LON, BENGALURU_LAT] as [number, number];
    // Meters to degrees
    const toDeg = (dx: number, dy: number): [number, number] => [
      c0[0] + dx / 108485,
      c0[1] + dy / 110852
    ];

    const lShapedCorners: [number, number][] = [
      toDeg(0, 0),
      toDeg(20, 0),
      toDeg(20, 10),
      toDeg(10, 10),
      toDeg(10, 20),
      toDeg(0, 20)
    ];

    const result = calculatePolygonAreaAndLengths(lShapedCorners);
    // Expected area: 300 sq m ~= 3,229 sq ft
    assert.ok(Math.abs(result.areaSqM - 300) <= 2, `L-shape area was ${result.areaSqM}, expected ~300 sq m`);
    assert.ok(Math.abs(result.areaSqFt - 3229) <= 25, `L-shape sq ft was ${result.areaSqFt}`);
    // Expected perimeter: 20 + 10 + 10 + 10 + 20 + 10 = 80m
    assert.ok(Math.abs(result.perimeterM - 80) <= 1, `Perimeter was ${result.perimeterM}, expected ~80m`);
    assert.strictEqual(result.edgeLengthsM.length, 6);
  });

  it("5. Right-Angled Triangular Parcel (30m x 40m = 600 sq m)", () => {
    const toDeg = (dx: number, dy: number): [number, number] => [
      BENGALURU_LON + dx / 108485,
      BENGALURU_LAT + dy / 110852
    ];

    const triangleCorners: [number, number][] = [
      toDeg(0, 0),
      toDeg(30, 0),
      toDeg(0, 40)
    ];

    const result = calculatePolygonAreaAndLengths(triangleCorners);
    // Area = (30 * 40) / 2 = 600 sq m = ~6,458 sq ft
    assert.ok(Math.abs(result.areaSqM - 600) <= 2, `Triangle area was ${result.areaSqM}, expected 600 sq m`);
    // Perimeter = 30 + 40 + 50 (hypotenuse) = 120m
    assert.ok(Math.abs(result.perimeterM - 120) <= 1, `Triangle perimeter was ${result.perimeterM}, expected 120m`);
  });

  it("6. Handling Closed Polygons with Duplicate Closing Point", () => {
    // GeoJSON polygons often repeat the first point at the end: [P0, P1, P2, P3, P0]
    const openCorners = createRectangularCorners(BENGALURU_LON, BENGALURU_LAT, 30, 40);
    const closedCorners = [...openCorners, openCorners[0]];

    const openResult = calculatePolygonAreaAndLengths(openCorners);
    const closedResult = calculatePolygonAreaAndLengths(closedCorners);

    assert.strictEqual(closedResult.edgeLengthsM.length, 4, "Should strip duplicate end point");
    assert.strictEqual(closedResult.areaSqFt, openResult.areaSqFt);
    assert.strictEqual(closedResult.perimeterM, openResult.perimeterM);
  });

  it("7. Boundary Cases: Invalid & Degenerate Polygons", () => {
    // Empty
    assert.strictEqual(calculatePolygonAreaAndLengths([]).areaSqFt, 0);
    // 1 point
    assert.strictEqual(calculatePolygonAreaAndLengths([[77.59, 12.97]]).areaSqFt, 0);
    // 2 points
    assert.strictEqual(calculatePolygonAreaAndLengths([[77.59, 12.97], [77.60, 12.98]]).areaSqFt, 0);
    // Null / Undefined
    assert.strictEqual(calculatePolygonAreaAndLengths(undefined as any).areaSqFt, 0);
  });
});
