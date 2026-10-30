import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { agentTools, validateToolCall, AgentToolCall } from "@/lib/naksha-tools";
import { NAKSHA_SYSTEM_PROMPT } from "@/lib/naksha-prompt";

export interface MapAction {
  type: "fly_to" | "toggle_view_mode" | "switch_basemap" | "set_floors" | "analyze_plot" | "toggle_layer";
  label: string;
  lat?: number; lon?: number; height?: number; pitch?: number; heading?: number;
  mode?: "2D" | "3D"; basemap?: "osm" | "google-hybrid";
  floors?: number; layer?: string; distanceKm?: number;
}

const toolCallSchema = z.object({
  id: z.string().min(1).max(200), type: z.literal("function"),
  function: z.object({ name: z.string().min(1).max(80), arguments: z.string().max(4000) }),
});
const requestSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant", "tool"]), content: z.string().max(24000).nullable(),
    tool_calls: z.array(toolCallSchema).max(6).optional(), tool_call_id: z.string().max(200).optional(),
  })).min(1).max(80),
  toolsEnabled: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    if (raw.length > 180000) return NextResponse.json({ error: "Conversation is too large. Start a new request." }, { status: 413 });
    const parsed = requestSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return NextResponse.json({ error: "Invalid conversation request." }, { status: 400 });
    const { messages, toolsEnabled } = parsed.data;
    // Never send credentials belonging to another provider to Groq.
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "Naksha's language service is not configured. Set GROQ_API_KEY on the server." }, { status: 503 });
    const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model, messages: [{ role: "system", content: NAKSHA_SYSTEM_PROMPT }, ...messages],
        ...(toolsEnabled ? { tools: agentTools, tool_choice: "auto", parallel_tool_calls: false } : {}),
        temperature: 0.3, max_tokens: 2400,
      }),
    });
    if (!response.ok) {
      console.warn("Naksha provider request failed", response.status);
      return NextResponse.json({ error: response.status === 429 ? "The language service is busy. Please retry shortly." : "The language service could not answer. Check the configured model and provider credentials." }, { status: 502 });
    }
    const data = await response.json();
    const message = data.choices?.[0]?.message;
    if (!message) throw new Error("Empty provider response");
    const calls = z.array(toolCallSchema).max(6).parse(message.tool_calls || []) as AgentToolCall[];
    for (const call of calls) validateToolCall(call);
    if (!calls.length && !message.content?.trim()) throw new Error("Empty provider reply");
    return NextResponse.json({ reply: message.content || "", toolCalls: calls, engine: `Naksha AI · ${model}` });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
    console.warn("Naksha request failed", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "The AI request timed out or returned an invalid operation. Please retry." }, { status: 502 });
  }
}
