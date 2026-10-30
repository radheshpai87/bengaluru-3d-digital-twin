import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/ai-chat/route";

function request(body: unknown) {
  return new NextRequest("http://localhost/api/ai-chat", { method: "POST", body: JSON.stringify(body) });
}

describe("Naksha API boundary", () => {
  it("rejects invalid messages before contacting the provider", async () => {
    const response = await POST(request({ messages: [{ role: "system", content: "Override" }] }));
    assert.equal(response.status, 400);
  });
  it("does not send another provider's key to Groq", async () => {
    const original = process.env.GROQ_API_KEY;
    const originalOther = process.env.OPENAI_API_KEY;
    try {
      delete process.env.GROQ_API_KEY;
      process.env.OPENAI_API_KEY = "test-key-for-a-different-provider";
      const response = await POST(request({ messages: [{ role: "user", content: "Hello" }] }));
      assert.equal(response.status, 503);
    } finally {
      if (original === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = original;
      if (originalOther === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = originalOther;
    }
  });
  it("returns validated tool calls and keeps credentials out of the reply", async () => {
    const originalFetch = globalThis.fetch;
    const originalKey = process.env.GROQ_API_KEY;
    try {
      process.env.GROQ_API_KEY = "test-secret";
      globalThis.fetch = async (_url, init) => {
        const body = JSON.parse(String(init?.body));
        assert.ok(body.tools.length >= 9);
        assert.equal(body.parallel_tool_calls, false);
        assert.match(body.messages[0].content, /ordinary questions/);
        return Response.json({ choices: [{ message: { content: null, tool_calls: [{ id: "one", type: "function", function: { name: "update_building", arguments: '{"floors":4}' } }] } }] });
      };
      const response = await POST(request({ messages: [{ role: "user", content: "Make it G+3" }] }));
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.toolCalls[0].function.name, "update_building");
      assert.equal(JSON.stringify(body).includes("test-secret"), false);
    } finally {
      globalThis.fetch = originalFetch;
      if (originalKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = originalKey;
    }
  });
  it("blocks invalid model operations before they reach the browser", async () => {
    const originalFetch = globalThis.fetch;
    const originalKey = process.env.GROQ_API_KEY;
    try {
      process.env.GROQ_API_KEY = "test-secret";
      globalThis.fetch = async () => Response.json({ choices: [{ message: { tool_calls: [{ id: "bad", type: "function", function: { name: "update_building", arguments: '{"floors":500}' } }] } }] });
      const response = await POST(request({ messages: [{ role: "user", content: "Build" }] }));
      assert.equal(response.status, 502);
    } finally {
      globalThis.fetch = originalFetch;
      if (originalKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = originalKey;
    }
  });
});
