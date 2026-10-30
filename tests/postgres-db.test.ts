import test from "node:test";
import assert from "node:assert/strict";
import {
  dbInsertParcel,
  dbGetParcels,
  dbInsertDueDiligence,
  dbGetDueDiligenceRecords,
  dbInsertPreset,
  dbGetPresets,
  getDbHealth,
  ParcelRecord,
  DueDiligenceRecord,
  StrataPresetRecord
} from "../src/lib/db";

test("PostgreSQL Persistence Layer & Enterprise DB Engine", async (t) => {
  await t.test("1. Verifies DB Health and operational status", async () => {
    const health = await getDbHealth();
    assert.ok(health.status === "OPERATIONAL" || health.status === "DEGRADED_OPERATIONAL");
    assert.strictEqual(health.driver, "pg (PostgreSQL)");
    assert.ok(typeof health.counts.parcels === "number");
    assert.ok(health.counts.parcels >= 2);
  });

  await t.test("2. Inserts and retrieves cadastral parcel records with BDA / BBMP zoning", async () => {
    const testParcel: ParcelRecord = {
      id: "parcel-koramangala-test-1",
      title: "Koramangala 80ft Road Commercial Plot",
      lat: 12.9352,
      lon: 77.6245,
      area_sqft: 4000,
      road_width_m: 24.4,
      permissible_far: 2.5,
      zoning_classification: "Commercial (C2)",
      lake_buffer_status: "CLEAR (>1.5km to Agara Lake)",
      is_compliant: true,
      user_id: "architect_tester"
    };

    const inserted = await dbInsertParcel(testParcel);
    assert.strictEqual(inserted.id, testParcel.id);
    assert.strictEqual(inserted.permissible_far, 2.5);

    const allParcels = await dbGetParcels();
    const found = allParcels.find((p) => p.id === testParcel.id);
    assert.ok(found, "Inserted parcel must be present in retrieved parcel list");
    assert.strictEqual(found?.road_width_m, 24.4);
  });

  await t.test("3. Inserts and queries due diligence compliance audit records", async () => {
    const auditRecord: DueDiligenceRecord = {
      id: "dd-koramangala-audit-test",
      parcel_id: "parcel-koramangala-test-1",
      title: "Koramangala 80ft Road Due Diligence Audit",
      lat: 12.9352,
      lon: 77.6245,
      road_width_m: 24.4,
      plot_depth_m: 50.0,
      permissible_far: 2.5,
      total_gfa_sqft: 10000,
      lake_buffer_violation: false,
      drain_buffer_violation: false,
      verdict: "COMPLIANT",
      report_json: {
        regulatoryByeLaw: "BBMP Building Bye-Laws 2020 §5.2",
        lakeClearance: "Passed 75m NGT Buffer Rule"
      }
    };

    const insertedAudit = await dbInsertDueDiligence(auditRecord);
    assert.strictEqual(insertedAudit.verdict, "COMPLIANT");
    assert.strictEqual(insertedAudit.total_gfa_sqft, 10000);

    const records = await dbGetDueDiligenceRecords();
    const foundAudit = records.find((r) => r.id === auditRecord.id);
    assert.ok(foundAudit, "Audit record must be queryable");
    assert.strictEqual(foundAudit?.verdict, "COMPLIANT");
  });

  await t.test("4. Persists 14-Strata architectural preset configurations", async () => {
    const customPreset: StrataPresetRecord = {
      id: "preset-custom-urban-14",
      name: "Custom 14-Strata Urban Cylinder",
      preset_mode: "14",
      stack_gap_m: 110,
      active_layers: [
        "basic", "building", "city_block", "building_use",
        "building_height", "building_floor", "floor_area",
        "green", "traffic", "contour_line", "business",
        "facility", "wind", "sunpath"
      ]
    };

    const insertedPreset = await dbInsertPreset(customPreset);
    assert.strictEqual(insertedPreset.id, customPreset.id);
    assert.strictEqual(insertedPreset.active_layers.length, 14);

    const presets = await dbGetPresets();
    const found = presets.find((p) => p.id === customPreset.id);
    assert.ok(found);
    assert.strictEqual(found?.preset_mode, "14");
    assert.strictEqual(found?.stack_gap_m, 110);
  });

  await t.test("5. Validates non-compliant parcel flagged with buffer violation", async () => {
    const violativeRecord: DueDiligenceRecord = {
      id: "dd-lake-violation-test",
      title: "Varthur Lake Frontage Site",
      lat: 12.9405,
      lon: 77.7421,
      road_width_m: 9.0,
      plot_depth_m: 25.0,
      permissible_far: 1.75,
      total_gfa_sqft: 4200,
      lake_buffer_violation: true,
      drain_buffer_violation: false,
      verdict: "NON_COMPLIANT",
      report_json: {
        violationReason: "Plot encroaches into 75m NGT lake buffer (Measured: 38m)"
      }
    };

    const saved = await dbInsertDueDiligence(violativeRecord);
    assert.strictEqual(saved.verdict, "NON_COMPLIANT");
    assert.strictEqual(saved.lake_buffer_violation, true);
  });
});
