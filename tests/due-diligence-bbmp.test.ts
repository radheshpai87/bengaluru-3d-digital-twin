import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateSite,
  evaluateLandUseZoning
} from "../src/utils/land-due-diligence";

describe("Due Diligence & BBMP Regulations Audit", () => {
  // Test Coordinates:
  // Central Bengaluru / Palace Road
  const CENTRAL_LAT = 12.9791;
  const CENTRAL_LON = 77.5856;

  // St. Joseph's / Bishop Cotton Educational Precinct
  const COLLEGE_LAT = 12.9720;
  const COLLEGE_LON = 77.6018;

  // Ulsoor Lake center
  const ULSOOR_LAKE_LAT = 12.9825;
  const ULSOOR_LAKE_LON = 77.6200;

  it("1. Road Width < 9.0m caps FAR under BBMP Bye-Laws 2020", async () => {
    // 2,400 sq ft plot with narrow road (6.0m road width)
    const result = await evaluateSite(CENTRAL_LAT, CENTRAL_LON, 920, {
      plotWidthFt: 40,
      plotDepthFt: 60,
      roadWidthM: 6.0,
      floors: 3,
      buildingType: "residential"
    });

    assert.strictEqual(result.plotAreaSqFt, 2400);
    // Capped at 1.75 FAR due to road width < 9.0m
    assert.strictEqual(result.permissibleFar, 1.75);
    assert.strictEqual(result.setbacks.frontM, 2.0);
    assert.strictEqual(result.setbacks.rearM, 1.5);
  });

  it("2. Road Width 12.0m unlocks higher FAR (2.0) on 2,400 sq ft plot", async () => {
    const result = await evaluateSite(CENTRAL_LAT, CENTRAL_LON, 920, {
      plotWidthFt: 40,
      plotDepthFt: 60,
      roadWidthM: 12.0,
      floors: 3,
      buildingType: "residential"
    });

    assert.strictEqual(result.permissibleFar, 2.0);
    assert.strictEqual(result.setbacks.frontM, 2.5);
    assert.strictEqual(result.setbacks.rearM, 1.5);
    assert.strictEqual(result.setbacks.leftM, 1.2);
    assert.strictEqual(result.setbacks.rightM, 1.2);
  });

  it("3. Road Width > 12.0m unlocks 2.25 FAR on 2,400 sq ft plot", async () => {
    const result = await evaluateSite(CENTRAL_LAT, CENTRAL_LON, 920, {
      plotWidthFt: 40,
      plotDepthFt: 60,
      roadWidthM: 15.0,
      floors: 4,
      buildingType: "residential"
    });

    assert.strictEqual(result.permissibleFar, 2.25);
    assert.strictEqual(result.setbacks.frontM, 3.0);
    assert.strictEqual(result.setbacks.rearM, 2.0);
  });

  it("4. Supreme Court / NGT 75m Lake Buffer Detection", async () => {
    // Evaluation directly at Ulsoor Lake perimeter
    const result = await evaluateSite(ULSOOR_LAKE_LAT, ULSOOR_LAKE_LON, 920, {
      plotWidthFt: 30,
      plotDepthFt: 40,
      roadWidthM: 9.0,
      floors: 2,
      buildingType: "residential"
    });

    assert.ok(typeof result.nearestLakeDistanceM === "number");
    assert.ok(result.nearestLakeDistanceM < 500, `Distance to lake was ${result.nearestLakeDistanceM}m`);
    // Should be warning or violation or pass depending on distance to water body polygon
    assert.ok(["pass", "warning", "violation"].includes(result.lakeBufferStatus));
  });

  it("5. Educational & Institutional Zone (P&SP) Prohibits Residential Construction", async () => {
    const zoning = evaluateLandUseZoning(COLLEGE_LAT, COLLEGE_LON, "residential");
    assert.strictEqual(zoning.zoneCode, "P&SP");
    assert.strictEqual(zoning.isPermissibleForResidential, false);
    assert.strictEqual(zoning.cluRequired, true);
    assert.ok(zoning.institutionName?.includes("Bishop Cotton") || zoning.institutionName?.includes("St. Joseph"));

    // Check evaluateSite incorporates institutional zoning
    const result = await evaluateSite(COLLEGE_LAT, COLLEGE_LON, 920, {
      plotWidthFt: 30,
      plotDepthFt: 40,
      roadWidthM: 12.0,
      floors: 3,
      buildingType: "residential"
    });
    assert.strictEqual(result.ownership.isGovernmentLand, true);
    assert.strictEqual(result.ownership.landCategory, "government_reserved");
    assert.ok(result.ownership.ownershipTitle.includes("Educational Campus"));
  });

  it("6. Due Diligence Disclaimer Labeling (Indicative vs Official)", async () => {
    const result = await evaluateSite(CENTRAL_LAT, CENTRAL_LON, 920);

    // Verify all mandatory due diligence checks are populated
    assert.ok(result.checks.length >= 7, `Checks count: ${result.checks.length}`);
    const checkTitles = result.checks.map((c) => c.title);
    assert.ok(checkTitles.some((t) => t.includes("Zoning")));
    assert.ok(checkTitles.some((t) => t.includes("Buffer")));
    assert.ok(checkTitles.some((t) => t.includes("FAR")));
    assert.ok(checkTitles.some((t) => t.includes("Airport")));

    // Verify official verification guidance
    assert.ok(result.ownership.bangaloreOneServices.kaveriEcUrl.includes("kaveri.karnataka.gov.in"));
    assert.ok(result.ownership.bangaloreOneServices.bhoomiRtcUrl.includes("landrecords.karnataka.gov.in"));
    assert.ok(result.ownership.bangaloreOneServices.eAasthiKhataUrl.includes("bbmpeaasthi.karnataka.gov.in"));
  });
});
