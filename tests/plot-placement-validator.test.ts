import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validatePointPlacement,
  validatePolygonPlot,
  haversineDistanceM
} from "../src/utils/PlotPlacementValidator";

describe("Plot Placement & Vacant Land Verification Engine", () => {
  it("1. Blocks plotting on existing buildings with OSM data attribution", () => {
    // Mock Cesium 3D Tile feature representing an existing building
    const mock3DBuildingFeature = {
      constructor: { name: "Cesium3DTileFeature" },
      getProperty: (key: string) => {
        if (key === "name") return "Raheja Towers Commercial";
        if (key === "building") return "commercial";
        return null;
      }
    };

    const res = validatePointPlacement(12.9716, 77.5946, mock3DBuildingFeature);
    assert.strictEqual(res.isValid, false);
    assert.strictEqual(res.isVacant, false);
    assert.strictEqual(res.conflictType, "BUILDING");
    assert.ok(res.conflictEntityName?.includes("Raheja Towers Commercial"));
    assert.ok(res.blockedReason?.includes("existing building footprint"));
    assert.ok(res.dataSource.includes("OpenStreetMap 3D Buildings"));
    assert.ok(res.statutoryRule?.includes("BBMP Building Bye-Laws 2020"));
  });

  it("2. Blocks plotting inside lakes (Ulsoor / Bellandur) with KLCDA data attribution", () => {
    // Inside Ulsoor Lake (12.9830, 77.6200)
    const resInside = validatePointPlacement(12.9830, 77.6200);
    assert.strictEqual(resInside.isValid, false);
    assert.strictEqual(resInside.conflictType, "LAKE");
    assert.strictEqual(resInside.conflictEntityName, "Ulsoor Lake");
    assert.ok(resInside.blockedReason?.includes("Ulsoor Lake"));
    assert.ok(resInside.dataSource.includes("Karnataka Lake Conservation"));
    assert.ok(resInside.statutoryRule?.includes("Supreme Court"));

    // Inside Bellandur Lake (12.9360, 77.6740)
    const resBellandur = validatePointPlacement(12.9360, 77.6740);
    assert.strictEqual(resBellandur.isValid, false);
    assert.strictEqual(resBellandur.conflictType, "LAKE");
    assert.strictEqual(resBellandur.conflictEntityName, "Bellandur Lake");
  });

  it("3. Blocks plotting within the 75m statutory Supreme Court / NGT lake buffer", () => {
    // 50m from Ulsoor Lake boundary (radius 520m, point at ~550m from center)
    const lakeLat = 12.9830;
    const lakeLon = 77.6200;
    // Offset by ~540m north
    const bufferPointLat = lakeLat + (550 / 110852);
    const dist = haversineDistanceM(lakeLat, lakeLon, bufferPointLat, lakeLon);
    assert.ok(dist > 520 && dist <= 595, `Distance ${dist} should be in 75m buffer zone`);

    const res = validatePointPlacement(bufferPointLat, lakeLon);
    assert.strictEqual(res.isValid, false);
    assert.strictEqual(res.conflictType, "LAKE");
    assert.ok(res.blockedReason?.includes("75-meter Supreme Court / NGT lake buffer"));
  });

  it("4. Blocks plotting inside public parks & botanical reserves (Cubbon Park / Lalbagh)", () => {
    // Inside Cubbon Park (12.9760, 77.5920)
    const resCubbon = validatePointPlacement(12.9760, 77.5920);
    assert.strictEqual(resCubbon.isValid, false);
    assert.strictEqual(resCubbon.conflictType, "PARK");
    assert.strictEqual(resCubbon.conflictEntityName, "Cubbon Park & Botanical Reserve");
    assert.ok(resCubbon.blockedReason?.includes("Cubbon Park"));
    assert.ok(resCubbon.dataSource.includes("BBMP Parks"));
    assert.ok(resCubbon.statutoryRule?.includes("Karnataka Parks"));

    // Inside Lalbagh Botanical Gardens (12.9500, 77.5840)
    const resLalbagh = validatePointPlacement(12.9500, 77.5840);
    assert.strictEqual(resLalbagh.isValid, false);
    assert.strictEqual(resLalbagh.conflictType, "PARK");
    assert.strictEqual(resLalbagh.conflictEntityName, "Lalbagh Botanical Gardens");
  });

  it("5. Blocks plotting within 15m of Namma Metro elevated viaducts (BMRCL clearance)", () => {
    // Purple Line coordinate near Trinity / MG Road: [77.618493, 12.972722]
    const metroPointLon = 77.618493;
    const metroPointLat = 12.972722;
    // 5m offset from metro line
    const nearMetroLat = metroPointLat + (5 / 110852);

    const res = validatePointPlacement(nearMetroLat, metroPointLon);
    assert.strictEqual(res.isValid, false);
    assert.strictEqual(res.conflictType, "METRO");
    assert.ok(res.conflictEntityName?.includes("Purple Line"));
    assert.ok(res.blockedReason?.includes("15-meter metro viaduct structural clearance"));
    assert.ok(res.dataSource.includes("BMRCL"));
    assert.ok(res.statutoryRule?.includes("Metro Railways (Construction of Works) Act"));
  });

  it("6. Blocks a 4-point polygon that intersects a metro alignment or water body", () => {
    // Polygon straddling across the Purple Line tracks
    const cuttingPolygon: [number, number][] = [
      [77.6180, 12.9720], // South of Purple Line
      [77.6190, 12.9720],
      [77.6190, 12.9735], // North of Purple Line
      [77.6180, 12.9735]
    ];

    const polyRes = validatePolygonPlot(cuttingPolygon);
    assert.strictEqual(polyRes.isValid, false);
    assert.ok(polyRes.conflictType === "METRO" || !polyRes.isValid);
    assert.ok(polyRes.blockedReason?.length! > 0);
  });

  it("7. Approves plotting on verified vacant / empty land with affirmative confirmation", () => {
    // A vacant development plot in Koramangala interior, well clear of lakes, parks, and metros
    const vacantLat = 12.9340;
    const vacantLon = 77.6290;

    const res = validatePointPlacement(vacantLat, vacantLon);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.isVacant, true);
    assert.strictEqual(res.blockedReason, undefined);
    assert.ok(res.dataSource.includes("OpenStreetMap"));
    assert.ok(res.recommendation?.includes("Plotting allowed") || res.recommendation?.includes("Proceed"));
  });

  it("8. Blocks plotting when elevation above terrain > 1.8m (clicking on 3D building roof/wall)", () => {
    // Ground level is 920m, clicked height is 938m (18m building roof)
    const roofElevationDelta = 18.0;
    const res = validatePointPlacement(12.9750, 77.5950, undefined, roofElevationDelta);
    assert.strictEqual(res.isValid, false);
    assert.strictEqual(res.isVacant, false);
    assert.strictEqual(res.conflictType, "BUILDING");
    assert.ok(res.blockedReason?.includes("existing building"));
    assert.ok(res.blockedReason?.includes("18m"));
    assert.ok(res.dataSource.includes("OpenStreetMap 3D Buildings"));
  });

  it("9. Blocks polygon boundary that encloses existing buildings (User's High Grounds scenario)", () => {
    // Quadrilateral drawn around High Point Apartments / High Grounds enclosing existing buildings
    const enclosingPolygon: [number, number][] = [
      [77.5850, 12.9830],
      [77.5890, 12.9830],
      [77.5890, 12.9870],
      [77.5850, 12.9870]
    ];

    const polyRes = validatePolygonPlot(enclosingPolygon);
    assert.strictEqual(polyRes.isValid, false);
    assert.strictEqual(polyRes.isVacant, false);
    assert.strictEqual(polyRes.conflictType, "BUILDING");
    assert.ok(polyRes.conflictEntityName?.includes("High Point") || polyRes.conflictEntityName?.includes("Building"));
    assert.ok(polyRes.blockedReason?.includes("encloses an existing building") || polyRes.blockedReason?.includes("existing building"));
    assert.ok(polyRes.dataSource.includes("OpenStreetMap Buildings"));
  });

  it("10. Rejects minified Cesium3DTileFeature in production builds", () => {
    // Minified class name 'o' with getProperty and primitive
    const minifiedFeature = {
      constructor: { name: "o" },
      primitive: { isCesium3DTileset: true },
      getProperty: (prop: string) => (prop === "name" ? "Prestige Meridian" : null)
    };

    const res = validatePointPlacement(12.9750, 77.5950, minifiedFeature);
    assert.strictEqual(res.isValid, false);
    assert.strictEqual(res.conflictType, "BUILDING");
    assert.strictEqual(res.conflictEntityName, "Prestige Meridian");
  });
});
