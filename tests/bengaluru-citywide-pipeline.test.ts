import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  toLocalMeters,
  toGeographicCoords,
  isWithinBengaluruBounds,
  BENGALURU_GLOBAL_ORIGIN,
  BENGALURU_METROPOLITAN_BOUNDS
} from "../src/utils/urban-3d-exporter";
import {
  identifyJurisdiction,
  isPointInsideAnyLake,
  evaluateBuildableLandFeasibility
} from "../src/utils/PlotPlacementValidator";
import {
  parseGeoJSONToInfrastructureFeatures,
  Infrastructure3DBuilder
} from "../src/utils/Infrastructure3DBuilder";

describe("Bengaluru Citywide 3D Mapping & Data Provenance Pipeline", () => {
  it("1. Validates public/data/coverage_report.json machine-readable audit", () => {
    const reportPath = path.join(process.cwd(), "public/data/coverage_report.json");
    assert.ok(fs.existsSync(reportPath), "coverage_report.json must exist in public/data");

    const raw = fs.readFileSync(reportPath, "utf-8");
    const report = json_or_null(raw);
    assert.ok(report !== null, "coverage_report.json must be valid JSON");

    assert.strictEqual(report.studyArea.totalCoverageAreaSqKm, 709.0);
    assert.ok(Array.isArray(report.studyArea.jurisdictions));
    assert.ok(report.studyArea.jurisdictions.length >= 4);

    assert.ok(Array.isArray(report.datasets));
    assert.strictEqual(report.datasets.length, 7);

    // Verify critical datasets are online
    for (const d of report.datasets) {
      assert.strictEqual(d.status, "VERIFIED_ONLINE", `Dataset ${d.file} must be verified online`);
      assert.ok(d.fileSizeBytes > 0, `Dataset ${d.file} must have positive file size`);
      assert.ok(d.featureCount > 0, `Dataset ${d.file} must have positive feature count`);
    }
  });

  it("2. Validates Dynamic Local Tangent Plane (DLTP) Metric Projection across city quadrants", () => {
    // Test points:
    // A: Vidhana Soudha (City Center)
    // B: Hebbal Flyover (North)
    // C: Electronic City BETL Toll Gate (South)
    // D: Whitefield ITPL (East)
    const testPoints = [
      { name: "Vidhana Soudha", lon: 77.5907, lat: 12.9797 },
      { name: "Hebbal Flyover", lon: 77.5920, lat: 13.0350 },
      { name: "Electronic City Phase 1", lon: 77.6635, lat: 12.8450 },
      { name: "Whitefield ITPL", lon: 77.7289, lat: 12.9854 }
    ];

    for (const pt of testPoints) {
      assert.ok(
        isWithinBengaluruBounds(pt.lon, pt.lat),
        `${pt.name} must fall within the 709 sq km metropolitan boundary`
      );

      // Project with local origin = point itself -> (0, 0)
      const [x0, y0] = toLocalMeters(pt.lon, pt.lat, pt.lon, pt.lat);
      assert.strictEqual(x0, 0.0);
      assert.strictEqual(y0, 0.0);

      // Project offset of +100m East, +100m North
      // 100m East in degrees lon = 100 / (111320 * cos(lat))
      const latRad = (pt.lat * Math.PI) / 180;
      const dLon = 100.0 / (111320 * Math.cos(latRad));
      const dLat = 100.0 / 110574;

      const [x100, y100] = toLocalMeters(pt.lon + dLon, pt.lat + dLat, pt.lon, pt.lat);
      assert.ok(Math.abs(x100 - 100.0) < 0.2, `Expected ~100m East, got ${x100}`);
      assert.ok(Math.abs(y100 - 100.0) < 0.2, `Expected ~100m North, got ${y100}`);

      // Reverse projection roundtrip
      const [revLon, revLat] = toGeographicCoords(x100, y100, pt.lon, pt.lat);
      assert.ok(Math.abs(revLon - (pt.lon + dLon)) < 1e-5, "Reverse lon roundtrip must match");
      assert.ok(Math.abs(revLat - (pt.lat + dLat)) < 1e-5, "Reverse lat roundtrip must match");
    }
  });

  it("3. Validates Strict Zero-Tree Lake Exclusion across Bellandur, Ulsoor, and Doddathoguru lakes", () => {
    // Waterbody center coordinates
    const lakeCoordinates = [
      { name: "Bellandur Lake", lon: 77.6740, lat: 12.9360 },
      { name: "Ulsoor Lake", lon: 77.6200, lat: 12.9830 },
      { name: "Sankey Tank", lon: 77.5740, lat: 13.0070 },
      { name: "Hebbal Lake", lon: 77.5920, lat: 13.0450 },
      { name: "Agara Lake", lon: 77.6360, lat: 12.9230 },
      { name: "Doddathoguru Lake", lon: 77.6560, lat: 12.8480 },
      { name: "Veerasandra Lake", lon: 77.6740, lat: 12.8420 }
    ];

    for (const lake of lakeCoordinates) {
      const isInside = isPointInsideAnyLake(lake.lon, lake.lat);
      assert.strictEqual(
        isInside,
        true,
        `Point in ${lake.name} must be detected as lake water; trees must be excluded`
      );
    }

    // Upland dry location away from water (MG Road / Brigade Road)
    const uplandPoint = { lon: 77.6078, lat: 12.9740 };
    assert.strictEqual(
      isPointInsideAnyLake(uplandPoint.lon, uplandPoint.lat),
      false,
      "Upland point on MG Road must not be classified as lake"
    );
  });

  it("4. Validates Multi-Jurisdictional Planning Authority Identification (ELCITA vs BBMP vs BDA)", () => {
    // ELCITA Phase 1 (Infosys / Wipro / Velankani)
    const elcitaJurisdiction = identifyJurisdiction(77.6635, 12.8450);
    assert.strictEqual(elcitaJurisdiction.authority, "ELCITA");
    assert.strictEqual(elcitaJurisdiction.isIndustrialTownship, true);
    assert.ok(elcitaJurisdiction.wardName.includes("Electronics City"));

    // Central BBMP (Vidhana Soudha / MG Road)
    const centralBBMP = identifyJurisdiction(77.5907, 12.9797);
    assert.strictEqual(centralBBMP.authority, "BBMP");
    assert.strictEqual(centralBBMP.isIndustrialTownship, false);
    assert.ok(centralBBMP.zoneName.includes("Central") || centralBBMP.zoneName.includes("Core"));

    // North BBMP (Hebbal / Yelahanka)
    const northBBMP = identifyJurisdiction(77.5920, 13.0350);
    assert.strictEqual(northBBMP.authority, "BBMP");
    assert.ok(northBBMP.zoneName.includes("Yelahanka") || northBBMP.zoneName.includes("North"));

    // East BBMP (Whitefield)
    const eastBBMP = identifyJurisdiction(77.7289, 12.9854);
    assert.strictEqual(eastBBMP.authority, "BBMP");
    assert.ok(eastBBMP.zoneName.includes("Mahadevapura") || eastBBMP.zoneName.includes("East"));
  });

  it("5. Validates Citywide 3D Elevated Infrastructure & Pier Generation", () => {
    const flyoversPath = path.join(process.cwd(), "public/data/bengaluru_flyovers_3d.geojson");
    const piersPath = path.join(process.cwd(), "public/data/bengaluru_flyover_piers.geojson");

    assert.ok(fs.existsSync(flyoversPath));
    assert.ok(fs.existsSync(piersPath));

    const flyoversGeoJSON = JSON.parse(fs.readFileSync(flyoversPath, "utf-8"));
    const piersGeoJSON = JSON.parse(fs.readFileSync(piersPath, "utf-8"));

    const features = parseGeoJSONToInfrastructureFeatures(flyoversGeoJSON);
    assert.ok(features.length >= 9, "Must parse all 9+ flyover & metro corridors");

    // Check BETL Expressway feature
    const betl = features.find(f => f.name.includes("BETL") || f.name.includes("Electronic City"));
    assert.ok(betl, "BETL Expressway must be compiled");
    assert.strictEqual(betl.type, "expressway");
    assert.ok(betl.coordinates.length >= 8);

    // Verify piers count
    assert.ok(
      piersGeoJSON.features.length > 2000,
      `Expected > 2,000 synthesized concrete piers, got ${piersGeoJSON.features.length}`
    );

    // Build 3D Infrastructure Mesh for a local selection
    const builder = new Infrastructure3DBuilder({
      centerLon: 77.6635,
      centerLat: 12.8450,
      clipRadiusM: 800
    });
    const renderResult = builder.buildInfrastructure(features);
    assert.ok(renderResult.group);
    assert.ok(renderResult.metrics.flyoverSegments >= 0);
  });

  it("6. Validates Statutory Buildable Land Feasibility Engine (YES, CAN BUILD vs CANNOT BUILD)", async () => {
    // Case A: Dry vacant land (High Grounds / Palace Orchards vacant plot)
    const vacantLand = await evaluateBuildableLandFeasibility(77.5850, 12.9980);
    assert.strictEqual(vacantLand.verdict, "YES, CAN BUILD");
    assert.strictEqual(vacantLand.isValid, true);
    assert.strictEqual(vacantLand.isVacant, true);

    // Case B: 35m from Bellandur Lake boundary (inside 75m NGT buffer)
    const lakeBufferViolation = await evaluateBuildableLandFeasibility(77.6630, 12.9350);
    assert.strictEqual(lakeBufferViolation.verdict, "CANNOT BUILD");
    assert.strictEqual(lakeBufferViolation.isValid, false);
    assert.strictEqual(lakeBufferViolation.conflictType, "LAKE");

    // Case C: Inside Cubbon Park public green reserve
    const parkViolation = await evaluateBuildableLandFeasibility(77.5920, 12.9740);
    assert.strictEqual(parkViolation.verdict, "CANNOT BUILD");
    assert.strictEqual(parkViolation.isValid, false);
    assert.strictEqual(parkViolation.conflictType, "PARK");
  });
});

function json_or_null(str: string): any {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}
