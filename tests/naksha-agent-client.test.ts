import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { boundedHistory, runAgentTurn } from "../src/lib/naksha-agent-client";
import { AgentMessage, AgentToolCall } from "../src/lib/naksha-tools";

const call = (name: AgentToolCall["function"]["name"], args: object = {}): AgentToolCall => ({
  id: name, type: "function", function: { name, arguments: JSON.stringify(args) },
});
describe("Naksha execution loop", () => {
  it("answers normal questions without executing map tools", async () => {
    const result = await runAgentTurn({ history: [], query: "Explain recursion", request: async () => ({ reply: "A function calling itself.", toolCalls: [], engine: "test" }), execute: async () => { throw Error("Should not execute"); } });
    assert.equal(result.reply, "A function calling itself.");
    assert.equal(result.operations.length, 0);
  });
  it("automatically reads fresh context before a land request", async () => {
    const names: string[] = [];
    await runAgentTurn({ history: [], query: "Can I build here?", readProjectBeforePlanning: true,
      execute: async call => { names.push(call.function.name); return { ok: true, data: { fingerprint: "current" } }; },
      request: async messages => {
        assert.equal(messages.at(-1)?.role, "tool");
        assert.match(messages.at(-1)?.content || "", /current/);
        return { reply: "Need applicable rules.", toolCalls: [], engine: "test" };
      },
    });
    assert.deepEqual(names, ["read_project"]);
  });
  it("evaluates a successful block update without another model planning call", async () => {
    const names: string[] = [];
    let rounds = 0;
    const result = await runAgentTurn({ history: [], query: "Make it G+3", evaluateAfterDesignChange: true,
      execute: async tool => { names.push(tool.function.name); return { ok: true }; },
      request: async () => ++rounds === 1 ? { reply: "", engine: "test", toolCalls: [call("update_building", { floors: 4 })] } : { reply: "Evaluated.", engine: "test", toolCalls: [] },
    });
    assert.deepEqual(names, ["update_building", "evaluate_plot"]);
    assert.equal(rounds, 2);
    assert.equal(result.operations.length, 2);
  });
  it("runs dependent tools in order and returns their evidence to the model", async () => {
    const executed: string[] = [];
    let rounds = 0;
    const result = await runAgentTurn({ history: [], query: "Set G+3 and evaluate", request: async messages => {
      rounds++;
      if (rounds === 1) return { reply: "", engine: "test", toolCalls: [call("update_building", { floors: 4 })] };
      assert.equal(messages.at(-1)?.role, "tool");
      if (rounds === 2) return { reply: "", engine: "test", toolCalls: [call("evaluate_plot")] };
      assert.match(messages.at(-1)?.content || "", /screening/);
      return { reply: "Four-storey concept evaluated.", engine: "test", toolCalls: [] };
    }, execute: async tool => { executed.push(tool.function.name); return { ok: true, data: "preliminary screening" }; } });
    assert.deepEqual(executed, ["update_building", "evaluate_plot"]);
    assert.equal(result.operations.length, 2);
  });
  it("reports operation failure to the model instead of claiming success", async () => {
    let rounds = 0;
    const result = await runAgentTurn({ history: [], query: "Evaluate", request: async messages => {
      if (++rounds === 1) return { reply: "", engine: "test", toolCalls: [call("evaluate_plot")] };
      assert.match(messages.at(-1)?.content || "", /No plot/);
      return { reply: "Select a plot first.", engine: "test", toolCalls: [] };
    }, execute: async () => { throw Error("No plot selected"); } });
    assert.equal(result.operations[0].ok, false);
    assert.equal(result.reply, "Select a plot first.");
  });
  it("caps repeated operations and requests a final answer without tools", async () => {
    let executions = 0;
    const result = await runAgentTurn({ history: [], query: "Inspect", request: async (_messages, enabled) => enabled
      ? { reply: "", engine: "test", toolCalls: [call("read_project")] }
      : { reply: "Reached the operation budget.", engine: "test", toolCalls: [] }, execute: async () => { executions++; return { ok: true }; } });
    assert.equal(executions, 8);
    assert.match(result.reply, /budget/);
  });
  it("preserves partial completion when the provider fails after a change", async () => {
    let rounds = 0;
    const result = await runAgentTurn({ history: [], query: "Update", request: async () => {
      if (++rounds > 1) throw Error("Service unavailable");
      return { reply: "", engine: "test", toolCalls: [call("update_building", { floors: 4 })] };
    }, execute: async () => ({ ok: true }) });
    assert.match(result.reply, /Completed operations: update building/);
    assert.equal(result.messages.at(-1)?.role, "assistant");
  });
  it("trims history only at complete user-turn boundaries", () => {
    const history: AgentMessage[] = [];
    for (let i = 0; i < 15; i++) history.push(
      { role: "user", content: `turn ${i}` },
      { role: "assistant", content: null, tool_calls: [call("read_project")] },
      { role: "tool", tool_call_id: "read_project", content: "{}" },
      { role: "assistant", content: "done" },
    );
    const trimmed = boundedHistory(history);
    assert.equal(trimmed[0].role, "user");
    assert.ok(trimmed.length <= 36);
    assert.equal(trimmed.filter(m => m.role === "tool").length, trimmed.filter(m => m.tool_calls).length);
  });
});
