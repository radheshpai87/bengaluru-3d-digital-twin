import { z } from "zod";
import { Message, SYSTEM, toolSchemas } from "@/lib/copilot";
import { currentUser } from "@/lib/server/auth";
import { settings } from "@/lib/server/settings";
import { count } from "@/lib/server/telemetry";
import { body, HttpError, limit, route } from "@/lib/server/http";

export const dynamic = "force-dynamic";
const Input = z.object({ messages: z.array(Message).min(1).max(40), site: z.string().max(100).transform((s) => s.replace(/[^\p{L}\p{N} .,'&()/-]/gu, " ")).nullish() });

/** Relays one turn to Groq. Signed-in only, because every call costs quota. */
export const POST = route(async (req) => {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Sign in to use the copilot.");
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new HttpError(503, "The copilot is off on this server. Add GROQ_API_KEY to turn it on.");
  if (!(await settings()).copilot) throw new HttpError(503, "The copilot is switched off for now.");
  const { messages, site } = await body(req, Input, 120_000);
  await limit(`ai:${u.id}`, 120, 3600);
  if (messages.at(-1)?.role === "user") count("copilot", "Questions");
  const ask = (model: string) => fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST", signal: AbortSignal.timeout(30_000), headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, temperature: 0.2, max_completion_tokens: 1200, messages: [{ role: "system", content: `${SYSTEM}\nNow: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "short" })}, India time. Leave the date alone unless the person names one.\n${site ? `A site is open now, named "${site}". Questions without a place are about it, so use the site tools directly and do not ask which place.` : "No site is open now."}` }, ...messages], tools: toolSchemas(), tool_choice: "auto" }),
  }).catch(() => { count("copilot", "Failed"); throw new HttpError(502, "The copilot did not respond. Please try again."); });
  let r = await ask(process.env.GROQ_MODEL ?? "openai/gpt-oss-120b");
  if (r.status === 429) r = await ask("openai/gpt-oss-20b");
  if (!r.ok) { count("copilot", r.status === 429 ? "Over the limit" : "Failed"); console.error("groq", r.status, (await r.text()).slice(0, 300)); throw new HttpError(r.status === 429 ? 429 : 502, r.status === 429 ? "The copilot is busy. Try again in a minute." : "The copilot could not answer. Please try again."); }
  const m = ((await r.json()) as { choices: { message: { content: string | null; tool_calls?: unknown[] } }[] }).choices[0]?.message;
  return { message: { role: "assistant", content: m?.content ?? null, ...(m?.tool_calls?.length ? { tool_calls: m.tool_calls } : {}) } };
});
