import { z } from "zod";
import { Message, SYSTEM, toolSchemas, View } from "@/lib/copilot";
import { gate } from "@/lib/gate";
import { MODELS } from "@/lib/models";
import { member } from "@/lib/server/auth";
import { body, HttpError, limit, route } from "@/lib/server/http";
import { answer, Busy, ready } from "@/lib/server/llm";
import { settings } from "@/lib/server/settings";
import { called, count } from "@/lib/server/telemetry";

export const dynamic = "force-dynamic";
const Input = z.object({ messages: z.array(Message).min(1).max(40), view: View, model: z.enum(MODELS.map((m) => m.id) as [string, ...string[]]).nullish(), last: z.boolean().default(false), lang: z.enum(["en", "kn", "ml"]).default("en") });

/** Which models this server can use. Names only: no keys, and no word on which services are set up beyond that. */
export const GET = route(async () => { await member(); const s = await settings(); return { models: s.copilot ? ready().map(({ id, label, by, note }) => ({ id, label, by, note })) : [] }; });

/** One turn of the conversation. Signed-in only, because every call uses free quota that everyone shares. */
export const POST = route(async (req) => {
  const u = await member(), s = await settings(); if (!s.copilot) throw new HttpError(503, "The copilot is switched off for now."); if (!ready().length) throw new HttpError(503, "The copilot has no AI model on this server yet.");
  const { messages, view, model, last: wrap, lang } = await body(req, Input, 90_000), last = messages[messages.length - 1];
  if (last.role === "user") { const g = gate(last.content); if (g) { count("copilot", "Answered without AI"); return { message: { role: "assistant", content: g.text }, by: null }; } await limit(`ai-day:${u.id}`, s.daily, 86400).catch(() => { throw new HttpError(429, `You have asked ${s.daily} questions today, which is the limit on these free models. It opens again tomorrow.`); }); count("copilot", "Questions"); }
  await limit(`ai:${u.id}`, 240, 3600);
  const now = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "short" }), system = `${SYSTEM}\nNOW: ${now}, India. Leave the date alone unless the person names one.\nON SCREEN: ${JSON.stringify(view)}${wrap ? "\nANSWER NOW from what the tools returned: what you did, what it shows, and what is still open. Use no more tools." : ""}${lang === "en" ? "" : `\nLANGUAGE: the app is in ${lang === "kn" ? "Kannada" : "Malayalam"}. Write every answer in ${lang === "kn" ? "Kannada (ಕನ್ನಡ)" : "Malayalam (മലയാളം)"}, in plain everyday words. Keep place names, road names, numbers and units as they are. Tool calls and their arguments stay in English.`}`;
  try { const r = await answer([{ role: "system", content: system }, ...messages], toolSchemas({ site: view.site, plot: view.plot }), model ?? null, wrap); called(u.id, "ai", r.calls); return { message: { role: "assistant", ...r.message }, by: r.model }; }
  catch (e) { if (!(e instanceof Busy)) throw e; if (e.calls) called(u.id, "ai", e.calls); count("copilot", "All models busy"); throw new HttpError(429, e.seconds > 3600 ? "The free AI models have used up today’s allowance. Everything else on the map still works." : `The AI models are busy. Try again in ${e.seconds > 90 ? `${Math.ceil(e.seconds / 60)} minutes` : `${Math.max(5, Math.ceil(e.seconds))} seconds`}.`); }
});
