import { z } from "zod";
import { AgentMessage, AgentToolCall, validateToolCall } from "./naksha-tools";

export const MAX_REQUEST_BYTES = 180000;
export class InputError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

// Preserve Unicode, Markdown and code. Remove invisible controls that can spoof
// display direction; do not strip meaningful programming examples or HTML text.
export function cleanText(value: string): string {
  return value.normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "");
}

export function redactSecrets(value: string, secrets: string[] = []): string {
  let result = value
    .replace(/\b(?:gsk_[A-Za-z0-9_-]{20,}|sk-(?:proj-)?[A-Za-z0-9_-]{20,})\b/g, "[REDACTED_KEY]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]{16,}=*/gi, "Bearer [REDACTED_TOKEN]");
  for (const secret of secrets) if (secret.length >= 8) result = result.split(secret).join("[REDACTED_SECRET]");
  return result;
}

const callSchema = z.object({ id: z.string().min(1).max(200), type: z.literal("function"),
  function: z.object({ name: z.string().min(1).max(80), arguments: z.string().max(4000) }).strict(),
}).strict();
const conversationSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant", "tool"]), content: z.string().max(24000).nullable(),
    tool_calls: z.array(callSchema).min(1).max(6).optional(), tool_call_id: z.string().min(1).max(200).optional(),
  }).strict()).min(1).max(80),
  toolsEnabled: z.boolean().default(true),
}).strict();

export function parseConversation(input: unknown) {
  const parsed = conversationSchema.safeParse(input);
  if (!parsed.success) throw new InputError("Invalid conversation request.");
  const messages = parsed.data.messages as AgentMessage[];
  const pending = new Set<string>();
  if (messages[0].role !== "user") throw new InputError("A conversation must start with a user message.");
  for (const message of messages) {
    if (message.role === "tool") {
      if (message.tool_calls || !message.tool_call_id || !pending.delete(message.tool_call_id) || message.content === null) throw new InputError("Unmatched tool result.");
      // Tool JSON must remain valid after normalization; nested strings are
      // cleaned recursively by sanitizeToolData at the execution boundary.
      try { JSON.parse(message.content); } catch { throw new InputError("Invalid tool result JSON."); }
    } else {
      if (pending.size || message.tool_call_id) throw new InputError("Incomplete tool sequence.");
      if (message.role === "user" && (message.tool_calls || !message.content?.trim())) throw new InputError("Supply a non-empty user message.");
      if (message.role === "assistant" && message.tool_calls) {
        for (const call of message.tool_calls) {
          if (pending.has(call.id)) throw new InputError("Duplicate tool call.");
          try { validateToolCall(call); } catch { throw new InputError("Invalid tool arguments."); }
          pending.add(call.id);
        }
      } else if (message.content === null) throw new InputError("Empty message.");
    }
    if (typeof message.content === "string") message.content = redactSecrets(cleanText(message.content));
  }
  if (pending.size || messages.at(-1)?.role === "assistant") throw new InputError("Supply a user message or completed tool results.");
  return { messages, toolsEnabled: parsed.data.toolsEnabled };
}

export async function readRequestJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES) throw new InputError("Conversation is too large.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new InputError("Missing request body.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) { await reader.cancel(); throw new InputError("Conversation is too large.", 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch { throw new InputError("Invalid JSON request."); }
}

export function sanitizeToolData(value: unknown, depth = 0): unknown {
  if (depth > 12) return "[Nested data omitted]";
  if (typeof value === "string") return redactSecrets(cleanText(value)).slice(0, 5000);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (Array.isArray(value)) return value.slice(0, 80).map(item => sanitizeToolData(item, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).slice(0, 80)
    .filter(([key]) => !["__proto__", "constructor", "prototype"].includes(key))
    .map(([key, item]) => [cleanText(key), sanitizeToolData(item, depth + 1)]));
  return value;
}

export function safeLink(value: string): string {
  if (/^#[A-Za-z0-9_-]+$/.test(value)) return value;
  if (/^\/api\/ai-knowledge\/source\?id=[a-z0-9-]+(?:#page=\d+)?$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (!["https:", "http:", "mailto:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch { return ""; }
}

export function sanitizeAnswer(value: string, secrets: string[] = []): string {
  return redactSecrets(cleanText(value), secrets).slice(0, 24000).split(/(```[\s\S]*?```|`[^`\n]*`)/g).map(part => part.startsWith("`") ? part : part
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/!\[[^\]]*\]\([^\n)]*\)/g, "[Image omitted]")
    .replace(/\[([^\]\n]+)\]\(([^\s)]+)\)/g, (_match, label: string, href: string) => safeLink(href) ? `[${label}](${safeLink(href)})` : label)).join("");
}

export function parseProviderCalls(input: unknown): AgentToolCall[] {
  const calls = z.array(callSchema).max(6).parse(input || []) as AgentToolCall[];
  const ids = new Set<string>();
  for (const call of calls) {
    if (ids.has(call.id)) throw new Error("Duplicate provider tool call");
    ids.add(call.id);
    validateToolCall(call);
  }
  return calls;
}
