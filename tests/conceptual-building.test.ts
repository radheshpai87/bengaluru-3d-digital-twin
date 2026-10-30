import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRectangularCorners } from "../src/utils/land-due-diligence";
import { computeBuildingFootprint, measureConceptualBuilding } from "../src/utils/conceptual-building";

describe("Conceptual block measurements", () => {
  const corners = createRectangularCorners(77.7289, 12.9854, 40, 60);
  it("measures achieved FAR from the displayed footprint instead of a coverage allowance", () => {
    const block = measureConceptualBuilding(corners, 4);
    assert.ok(Math.abs(block.achievedFar - 2.6896) < 0.02);
    assert.ok(Math.abs(block.totalFloorAreaSqFt - 2400 * 0.82 ** 2 * 4) < 15);
    assert.ok(block.achievedFar > 2, "G+3 concept exceeds a screening FAR of two");
    assert.ok(measureConceptualBuilding(corners, 2).achievedFar < 2);
  });
  it("treats closed and unclosed plot rings identically", () => {
    assert.deepEqual(computeBuildingFootprint([...corners, corners[0]]), computeBuildingFootprint(corners));
    assert.deepEqual(measureConceptualBuilding([...corners, corners[0]], 4), measureConceptualBuilding(corners, 4));
  });
});
