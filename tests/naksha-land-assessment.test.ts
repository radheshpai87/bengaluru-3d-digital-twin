import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { assessLand, landIntent, projectFingerprint, renderLandAssessment } from "../src/lib/land-assessment";
import { AgentMessage, ToolName } from "../src/lib/naksha-tools";

const fingerprint = "a".repeat(64);
export const evaluationFixture = {
  fingerprint, plotAreaSqFt: 2400, estimatedFar: 2, estimatedMaxHeightM: 30,
  configuredBuilding: { floors: 4, buildingType: "residential", roadWidthM: 12 },
  conceptualBlock: { footprintAreaSqFt: 1614, totalFloorAreaSqFt: 6456 },
  screeningRestriction: null,
  lakeScreening: { status: "pass" }, drainScreening: { status: "pass" },
};
export function evidenceMessages(query = "Can I build G+3 here?", evaluation: unknown = evaluationFixture): AgentMessage[] {
  const messages: AgentMessage[] = [{ role: "user", content: query }];
  for (const [name, data] of [["read_project", { fingerprint }], ["evaluate_plot", evaluation]] as [ToolName, unknown][]) {
    messages.push({ role: "assistant", content: null, tool_calls: [{ id: name, type: "function", function: { name, arguments: "{}" } }] },
      { role: "tool", tool_call_id: name, content: JSON.stringify({ ok: true, data }) });
  }
  return messages;
}

describe("Conditional land conclusions", () => {
  it("keeps normal chat, navigation and concept explanations lightweight", () => {
    for (const query of ["Hello", "Go to Whitefield", "Explain FAR", "Tell me a joke about land", "Undo the last AI building change"]) assert.equal(landIntent(query), "none");
    assert.equal(landIntent("Is this government land?"), "ownership");
    assert.equal(landIntent("Is this land approvable?"), "planning");
    assert.equal(landIntent("Build a big tower in this residential area"), "planning");
    assert.equal(landIntent("Can I build here? Also tell me a joke."), "planning");
    assert.equal(landIntent("Make it G+3"), "adjustment");
  });
  it("leads with a conflict and recalculates a floor-only alternative", () => {
    const assessment = assessLand(evidenceMessages())!;
    assert.equal(assessment.outcome, "CONFLICT_IDENTIFIED");
    const text = renderLandAssessment(assessment);
    assert.match(text, /2\.69/);
    assert.match(text, /2 total storeys \(G\+1\), FAR 1\.34/);
    assert.match(text, /does not resolve ownership/);
  });
  it("does not promote a FAR pass or residential label to approval", () => {
    const assessment = assessLand(evidenceMessages("Can I build here?", { ...evaluationFixture, configuredBuilding: { ...evaluationFixture.configuredBuilding, floors: 2 }, conceptualBlock: { footprintAreaSqFt: 1614, totalFloorAreaSqFt: 3228 } }))!;
    assert.equal(assessment.outcome, "INSUFFICIENT_EVIDENCE");
    assert.match(renderLandAssessment(assessment), /residential-area label alone does not permit a large building/);
  });
  it("discards mismatched, stale and inconsistent evidence", () => {
    assert.equal(assessLand(evidenceMessages(undefined, { ...evaluationFixture, fingerprint: "b".repeat(64) }))!.outcome, "INSUFFICIENT_EVIDENCE");
    const old = evidenceMessages();
    old.push({ role: "assistant", content: "old answer" }, { role: "user", content: "Can I build here?" });
    assert.match(renderLandAssessment(assessLand(old)!), /No fresh, matching/);
    assert.match(renderLandAssessment(assessLand(evidenceMessages(undefined, { ...evaluationFixture, conceptualBlock: { footprintAreaSqFt: 100, totalFloorAreaSqFt: 6456 } }))!), /inconsistent/);
  });
  it("never derives ownership from a location or evaluator label", () => {
    const assessment = assessLand(evidenceMessages("Is this government land?"))!;
    assert.equal(assessment.outcome, "INSUFFICIENT_EVIDENCE");
    assert.match(assessment.conclusion, /cannot establish whether this is government or private/);
  });
  it("preserves other restrictions when offering FAR alternatives", () => {
    const assessment = assessLand(evidenceMessages(undefined, { ...evaluationFixture, screeningRestriction: "possible environmental restriction" }))!;
    assert.match(renderLandAssessment(assessment), /possible environmental or land-use restriction/);
    assert.match(renderLandAssessment(assessment), /fits only the provisional/);
  });
  it("detects excessive ground coverage even when FAR fits", () => {
    const assessment = assessLand(evidenceMessages("Can I build here?", {
      ...evaluationFixture, estimatedMaxCoveragePct: 65,
      configuredBuilding: { ...evaluationFixture.configuredBuilding, floors: 2 },
      conceptualBlock: { footprintAreaSqFt: 1614, totalFloorAreaSqFt: 3228 },
    }))!;
    assert.equal(assessment.outcome, "CONFLICT_IDENTIFIED");
    assert.match(renderLandAssessment(assessment), /Reducing floors alone does not reduce this footprint/);
  });
  it("changes fingerprint when geometry or building settings change", async () => {
    const plot = { corners: [[77, 12], [78, 12], [78, 13]] };
    assert.notEqual(await projectFingerprint(plot, { floors: 2 }), await projectFingerprint(plot, { floors: 4 }));
    assert.notEqual(await projectFingerprint(plot, { floors: 2 }), await projectFingerprint({ corners: [[76, 12], [78, 12], [78, 13]] }, { floors: 2 }));
  });
});
