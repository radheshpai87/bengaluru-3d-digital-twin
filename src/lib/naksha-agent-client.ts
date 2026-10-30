import { AgentMessage, AgentToolCall, ToolResult, validateToolCall } from "./naksha-tools";
import { sanitizeToolData } from "./ai-guards";
import { landIntent } from "./land-assessment";

function boundedToolResult(result: ToolResult): ToolResult {
  const clean = sanitizeToolData(result) as ToolResult;
  return JSON.stringify(clean).length > 23000 ? { ok: false, error: "Tool result is too large; use a smaller geographic scope." } : clean;
}

export interface AgentReply { reply: string; toolCalls: AgentToolCall[]; engine: string }
export interface AgentTurnResult {
  reply: string;
  engine: string;
  messages: AgentMessage[];
  operations: { name: string; ok: boolean; error?: string }[];
}

// Drop whole old turns so tool replies never lose their assistant call.
export function boundedHistory(history: AgentMessage[]): AgentMessage[] {
  let start = 0;
  while (history.length - start > 36) {
    const next = history.findIndex((message, index) => index > start && message.role === "user");
    if (next === -1) return [];
    start = next;
  }
  return history.slice(start);
}

export async function runAgentTurn(options: {
  history: AgentMessage[];
  query: string;
  request: (messages: AgentMessage[], toolsEnabled: boolean) => Promise<AgentReply>;
  execute: (call: AgentToolCall) => Promise<ToolResult>;
  onProgress?: (message: string) => void;
  readProjectBeforePlanning?: boolean;
  evaluateAfterDesignChange?: boolean;
}): Promise<AgentTurnResult> {
  const messages: AgentMessage[] = [...boundedHistory(options.history), { role: "user", content: options.query }];
  const operations: AgentTurnResult["operations"] = [];
  let engine = "Naksha AI";
  let count = 0;
  try {
    if (options.readProjectBeforePlanning && landIntent(options.query, options.history.findLast(message => message.role === "user")?.content || "") !== "none") {
      const call: AgentToolCall = { id: `context-${Date.now()}`, type: "function", function: { name: "read_project", arguments: "{}" } };
      messages.push({ role: "assistant", content: null, tool_calls: [call] });
      options.onProgress?.("Reading the current plot and design…");
      let result: ToolResult;
      try { result = boundedToolResult(await options.execute(call)); }
      catch { result = { ok: false, error: "Current project context is unavailable." }; }
      operations.push({ name: call.function.name, ok: result.ok, error: result.error });
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      count++;
    }
    if (landIntent(options.query, options.history.findLast(message => message.role === "user")?.content || "") === "availability" && count < 8) {
      const call: AgentToolCall = { id: `map-${Date.now()}`, type: "function", function: { name: "inspect_map", arguments: "{}" } };
      messages.push({ role: "assistant", content: null, tool_calls: [call] });
      options.onProgress?.("Inspecting map features in the current view…");
      let result: ToolResult;
      try { result = boundedToolResult(await options.execute(call)); }
      catch { result = { ok: false, error: "The current map could not be inspected." }; }
      operations.push({ name: call.function.name, ok: result.ok, error: result.error });
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      count++;
    }
    for (let round = 0; round <= 8; round++) {
      options.onProgress?.(round === 0 ? "Thinking…" : "Reviewing results…");
      const response = await options.request(messages, count < 8);
      engine = response.engine;
      const calls = response.toolCalls || [];
      if (!calls.length) {
        if (!response.reply.trim()) throw new Error("The language service returned an empty answer.");
        messages.push({ role: "assistant", content: response.reply });
        return { reply: response.reply, engine, messages, operations };
      }
      if (count >= 8 || calls.length > 6) throw new Error("Operation limit reached. Please continue with a smaller request.");
      messages.push({ role: "assistant", content: response.reply || null, tool_calls: calls });
      let designChanged = false;
      let evaluatedAfterChange = false;
      for (const call of calls) {
        let result: ToolResult;
        try {
          validateToolCall(call);
          if (count >= 8) throw new Error("Operation limit reached; this operation was not executed.");
          count++;
          options.onProgress?.(`Working: ${call.function.name.replaceAll("_", " ")}…`);
          result = boundedToolResult(await options.execute(call));
        } catch (error) {
          result = { ok: false, error: error instanceof Error ? error.message : "Operation failed." };
        }
        operations.push({ name: call.function.name, ok: result.ok, error: result.error });
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
        if (call.function.name === "update_building" && result.ok) { designChanged = true; evaluatedAfterChange = false; }
        if (call.function.name === "evaluate_plot" && result.ok) evaluatedAfterChange = true;
      }
      // A successful block update already supplies all inputs needed for the
      // deterministic evaluation. Avoid another model round-trip to request it.
      if (options.evaluateAfterDesignChange && designChanged && !evaluatedAfterChange && count < 8
        && !/(?:do not|don't|without)\s+(?:evaluat|analy)/i.test(options.query)) {
        const call: AgentToolCall = { id: `evaluate-${Date.now()}-${count}`, type: "function", function: { name: "evaluate_plot", arguments: "{}" } };
        messages.push({ role: "assistant", content: null, tool_calls: [call] });
        options.onProgress?.("Checking the updated block…");
        let result: ToolResult;
        try { result = boundedToolResult(await options.execute(call)); }
        catch { result = { ok: false, error: "The updated block could not be evaluated." }; }
        count++;
        operations.push({ name: call.function.name, ok: result.ok, error: result.error });
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      }
    }
    throw new Error("Operation limit reached. Please continue with a smaller request.");
  } catch (error) {
    const reason = error instanceof Error ? error.message : "The AI request failed.";
    const completed = operations.filter(operation => operation.ok).map(operation => operation.name.replaceAll("_", " "));
    const reply = `${reason}${completed.length ? `\n\nCompleted operations: ${completed.join(", ")}. Changes already applied remain on the map.` : " No map changes were confirmed."}`;
    // Keep partial work in context so retry does not silently repeat side effects.
    messages.push({ role: "assistant", content: reply });
    return { reply, engine, messages, operations };
  }
}
