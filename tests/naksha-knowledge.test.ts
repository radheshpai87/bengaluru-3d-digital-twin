import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { advertisementMetadata, retrieveKnowledge } from "../src/lib/planning-knowledge";

describe("Subject-scoped local retrieval", () => {
  it("never uses advertisement rules as general FAR or setback law", () => {
    const passages = retrieveKnowledge("residential building FAR setback height road access");
    assert.ok(passages.length > 0);
    assert.ok(passages.every(passage => passage.sourceId !== advertisementMetadata.id && passage.verification.includes("UNVERIFIED")));
  });
  it("retrieves the supplied PDF with page citations for signage questions", () => {
    assert.equal(advertisementMetadata.pageCount, 34);
    const passages = retrieveKnowledge("advertisement billboard permission");
    assert.ok(passages.length > 0);
    assert.ok(passages.every(passage => passage.page && passage.citation.includes("#page=") && passage.topic === "advertisement-signage"));
  });
  it("returns no irrelevant evidence for a normal question", () => {
    assert.deepEqual(retrieveKnowledge("recursion Fibonacci algorithm"), []);
  });
});
