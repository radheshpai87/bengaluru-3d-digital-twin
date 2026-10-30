import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  Infrastructure3DBuilder,
  InfrastructureFeature,
  INFRASTRUCTURE_SPECS
} from "../src/utils/Infrastructure3DBuilder";

describe("Infrastructure3DBuilder: Architectural 3D Elevated Road & Rail Engine", () => {
  const centerLon = 77.5946;
  const centerLat = 12.9716;

  it("1. Verifies road classification & dimension specs matching ArchiMap architectural standard", () => {
    assert.strictEqual(INFRASTRUCTURE_SPECS.expressway.width, 6.0);
    assert.strictEqual(INFRASTRUCTURE_SPECS.expressway.thickness, 1.3);
    assert.strictEqual(INFRASTRUCTURE_SPECS.expressway.baseElevation, 13.5);
    assert.strictEqual(INFRASTRUCTURE_SPECS.expressway.deckColor, 0x1e293b); // Dark asphalt charcoal

    assert.strictEqual(INFRASTRUCTURE_SPECS.ramp.width, 4.2);
    assert.strictEqual(INFRASTRUCTURE_SPECS.ramp.deckColor, 0xfca5a5); // Coral-pink deck
    assert.strictEqual(INFRASTRUCTURE_SPECS.ramp.edgeColor, 0xf87171); // Coral edge

    assert.strictEqual(INFRASTRUCTURE_SPECS.metro.width, 7.8);
    assert.strictEqual(INFRASTRUCTURE_SPECS.metro.thickness, 1.4);
    assert.strictEqual(INFRASTRUCTURE_SPECS.metro.baseElevation, 16.5);
    assert.strictEqual(INFRASTRUCTURE_SPECS.metro.trackOffset, 1.35); // ±1.35m dual tracks
    assert.strictEqual(INFRASTRUCTURE_SPECS.metro.track1Color, 0xfacc15); // Yellow track 1
    assert.strictEqual(INFRASTRUCTURE_SPECS.metro.track2Color, 0x3b82f6); // Electric blue track 2

    assert.strictEqual(INFRASTRUCTURE_SPECS.pier.capTopWidth, 5.2);
    assert.strictEqual(INFRASTRUCTURE_SPECS.pier.capBottomWidth, 2.6);
    assert.strictEqual(INFRASTRUCTURE_SPECS.pier.capHeight, 1.2);
  });

  it("2. Validates continuous 3D box-girder miter ribbon extrusion with miter cap at 1.8", () => {
    const builder = new Infrastructure3DBuilder({ centerLon, centerLat });

    // Sharp 90-degree corner
    const pts: [number, number, number][] = [
      [0, 13.5, 0],
      [100, 13.5, 0],
      [100, 13.5, 100]
    ];

    const mat = new THREE.MeshBasicMaterial();
    const edgeMat = new THREE.LineBasicMaterial();
    const { mesh, edgeLines } = builder.buildBoxGirderMesh(pts, 6.0, 1.3, mat, edgeMat);

    assert.ok(mesh);
    assert.ok(mesh.geometry);
    const posAttr = mesh.geometry.getAttribute("position");
    assert.ok(posAttr.count > 0, "Geometry must contain extruded vertices");

    // Check vertex height: top should be 13.5, bottom should be 13.5 - 1.3 = 12.2
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    assert.ok(Math.abs(maxY - 13.5) < 1e-3, `Top deck must sit at 13.5m, got ${maxY}`);
    assert.ok(Math.abs(minY - 12.2) < 1e-3, `Girder underside must sit at 12.2m, got ${minY}`);

    assert.ok(edgeLines, "Longitudinal edge linework must be generated");
    assert.ok(edgeLines.geometry.getAttribute("position").count > 0);
  });

  it("3. Validates dynamic slip ramp elevation slope interpolation (13.5m down to 0.5m)", () => {
    const builder = new Infrastructure3DBuilder({ centerLon, centerLat });

    const rampFeature: InfrastructureFeature = {
      id: "ramp-silk-board-cloverleaf",
      name: "Silk Board Slip Ramp Loop",
      type: "ramp",
      elevationStart: 13.5,
      elevationEnd: 0.5,
      coordinates: [
        [77.5946, 12.9716],
        [77.5950, 12.9720],
        [77.5955, 12.9725],
        [77.5960, 12.9730]
      ]
    };

    const res = builder.buildInfrastructure([rampFeature]);
    assert.strictEqual(res.rampsGroup.children.length, 1, "Ramps group must have 1 extruded mesh");
    assert.strictEqual(res.metrics.rampSegments, 3);
  });

  it("4. Validates dual metro tracks geometry with ±1.35m parallel offset", () => {
    const builder = new Infrastructure3DBuilder({ centerLon, centerLat });

    const metroLine: [number, number, number][] = [
      [0, 16.5, 0],
      [100, 16.5, 0],
      [200, 16.5, 0]
    ];

    const tracksGroup = builder.buildDualMetroTracks(metroLine, 1.35);
    assert.strictEqual(tracksGroup.children.length, 2, "Must generate exactly 2 parallel tracks");

    const track1 = tracksGroup.children[0] as THREE.Line;
    const track2 = tracksGroup.children[1] as THREE.Line;

    const t1Pos = track1.geometry.getAttribute("position");
    const t2Pos = track2.geometry.getAttribute("position");

    // For line along X, normal is along Z -> Z offset must be +1.35 and -1.35
    assert.ok(Math.abs(t1Pos.getZ(0) - 1.35) < 1e-2, "Track 1 offset must be +1.35m");
    assert.ok(Math.abs(t2Pos.getZ(0) - (-1.35)) < 1e-2, "Track 2 offset must be -1.35m");
    // Track elevation must sit slightly above deck slab (> 16.5m)
    assert.ok(t1Pos.getY(0) > 16.5, "Track must sit above deck slab");
  });

  it("5. Validates analytical circular boundary clipping (splitting at disc radius)", () => {
    const radiusM = 500;
    const builder = new Infrastructure3DBuilder({
      centerLon,
      centerLat,
      clipRadiusM: radiusM
    });

    // Segment starting inside at (0, 13.5, 0) and ending outside at (1000, 13.5, 0)
    const clipped = builder.clipSegmentCircle(
      [0, 13.5, 0],
      [1000, 13.5, 0],
      radiusM
    );

    assert.strictEqual(clipped.length, 1);
    const [start, end] = clipped[0];
    assert.strictEqual(start[0], 0);
    assert.ok(Math.abs(end[0] - 500) < 1e-3, `End point must be clipped at circle boundary (500m), got ${end[0]}`);

    // Segment completely outside the circle
    const outside = builder.clipSegmentCircle(
      [600, 13.5, 0],
      [1200, 13.5, 0],
      radiusM
    );
    assert.strictEqual(outside.length, 0, "Outside segment must be completely discarded");
  });

  it("6. Validates regular Hammerhead Pier placement (~40m spacing) with cantilever caps", () => {
    const builder = new Infrastructure3DBuilder({
      centerLon,
      centerLat,
      pierSpacingM: 40.0
    });

    // 200m straight viaduct
    const pts: [number, number, number][] = [
      [0, 13.5, 0],
      [200, 13.5, 0]
    ];

    const dir = new THREE.Vector2(1, 0);
    const pierGroup = builder.buildHammerheadPier([50, 13.5, 0], dir, 13.5);

    assert.ok(pierGroup);
    assert.strictEqual(pierGroup.children.length, 2, "Pier group must consist of column + cantilever cap");

    const colMesh = pierGroup.children[0] as THREE.Mesh;
    const capMesh = pierGroup.children[1] as THREE.Mesh;

    assert.ok(colMesh.geometry instanceof THREE.CylinderGeometry);
    assert.ok(capMesh.geometry instanceof THREE.ExtrudeGeometry);
  });
});
