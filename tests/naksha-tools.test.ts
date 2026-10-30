import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { agentTools, toolSchemas, validateToolCall, AgentToolCall } from "../src/lib/naksha-tools";

describe("Naksha tool contracts", () => {
  it("rejects unknown operations and malformed arguments", () => {
    const call = (name: string, args: string) => ({ id: "test", type: "function", function: { name, arguments: args } }) as AgentToolCall;
    assert.throws(() => validateToolCall(call("delete_project", "{}")));
    assert.throws(() => validateToolCall(call("navigate", "{bad}")));
    assert.throws(() => validateToolCall(call("navigate", '{"lat":91,"lon":77}')));
    assert.throws(() => validateToolCall(call("navigate", '{"lat":12,"lon":77,"script":"run"}')));
  });
  it("requires explicit visibility and nonempty valid building updates", () => {
    assert.equal(toolSchemas.set_layer_visibility.safeParse({ layer: "lakes" }).success, false);
    assert.equal(toolSchemas.update_building.safeParse({}).success, false);
    assert.equal(toolSchemas.update_building.safeParse({ floors: 3.5 }).success, false);
    assert.equal(toolSchemas.update_building.safeParse({ floors: 31 }).success, false);
    assert.equal(toolSchemas.update_building.safeParse({ floors: 4 }).success, true);
  });
  it("exports all twelve tools as provider function schemas", () => {
    assert.equal(agentTools.length, 12);
    assert.ok(agentTools.every(tool => tool.function.parameters.type === "object"));
  });
});
