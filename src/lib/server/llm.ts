import "server-only";
import { MODELS, type Model } from "../models";
import { settings } from "./settings";
import { count, took } from "./telemetry";

/** One conversation turn, sent to the first model that can take it. A model that is busy, broken or out of quota rests for a while and the next one answers. */
const g = globalThis as { __nakshaRest?: Map<string, { until: number; why: string }> }, resting = (g.__nakshaRest ??= new Map());
export const ready = () => MODELS.filter((m) => process.env[m.key]?.trim());
export const state = () => MODELS.map((m) => { const r = resting.get(m.id); return { id: m.id, label: m.label, by: m.by, key: m.key, on: !!process.env[m.key]?.trim(), resting: r && r.until > Date.now() ? { seconds: Math.ceil((r.until - Date.now()) / 1000), why: r.why } : null }; });
export interface Answer { content: string | null; tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[] }
export class Busy extends Error { constructor(readonly calls: number, readonly seconds: number) { super("busy"); } }

const rest = (m: Model, ms: number, why: string) => resting.set(m.id, { until: Date.now() + ms, why });
/** How long a busy service asks us to wait. Daily limits can be hours. */
function pause(h: Headers, text: string) { const s = Number(h.get("retry-after")), t = text.match(/try again in (?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/i); return Math.min(6 * 3600_000, Math.max(4000, s > 0 ? s * 1000 : t ? (+(t[1] ?? 0) * 3600 + +(t[2] ?? 0) * 60 + +t[3]) * 1000 + 500 : 60_000)); }

/** `last` asks for the answer itself, with no more commands. */
export async function answer(messages: unknown[], tools: unknown[], wish: string | null, last = false): Promise<{ message: Answer; model: string; calls: number }> {
  const main = (await settings()).model, rank = (m: Model) => (m.id === wish ? -2 : m.id === main ? -1 : MODELS.indexOf(m)), all = ready().sort((a, b) => rank(a) - rank(b)), now = Date.now(); let calls = 0;
  // The good ones answer clearly better. If all of them are resting, a short wait beats a quick answer from a weaker one.
  const left = Math.min(...all.filter((m) => m.good).map((m) => (resting.get(m.id)?.until ?? 0) - now)); if (left > 0 && left <= 14_000) await new Promise((r) => setTimeout(r, left + 150));
  const open = all.filter((m) => (resting.get(m.id)?.until ?? 0) <= Date.now());
  for (const m of open.slice(0, 5)) {
    calls++; const t = performance.now(); let r: Response;
    try { r = await fetch(`${m.url}/chat/completions`, { method: "POST", signal: AbortSignal.timeout(28_000), headers: { Authorization: `Bearer ${process.env[m.key]!.trim()}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: m.model, temperature: 0.2, max_tokens: 1000, messages, tools, tool_choice: last ? "none" : "auto", ...m.extra }) }); }
    catch { count("ai:fail", `${m.id} did not answer`); rest(m, 45_000, "It did not answer"); continue; }
    if (!r.ok) {
      const text = (await r.text()).slice(0, 600);
      if (r.status === 429 || r.status === 413) { count("ai:fail", `${m.id} over its limit`); rest(m, r.status === 413 ? 5000 : pause(r.headers, text), "Over its free limit"); }
      else if (/tool_use_failed|tool call|failed_generation/i.test(text)) count("ai:fail", `${m.id} garbled a command`); // this turn only: another model takes it
      else { console.error("ai", m.id, r.status, text.slice(0, 200)); count("ai:fail", `${m.id} error ${r.status}`); rest(m, r.status === 401 || r.status === 403 || r.status === 404 ? 1800_000 : 60_000, r.status === 401 || r.status === 403 ? "Its key was refused" : `Error ${r.status}`); }
      continue;
    }
    const d = (await r.json().catch(() => null)) as { choices?: { message?: Answer }[]; usage?: { total_tokens?: number } } | null, q = d?.choices?.[0]?.message; if (!q || (!q.content?.trim() && !q.tool_calls?.length)) { count("ai:fail", `${m.id} gave an empty answer`); continue; }
    count("ai:ok", m.id); count("ai:tokens", m.id, Math.round(d?.usage?.total_tokens ?? 0)); took(`ai:${m.id}`, performance.now() - t);
    const calls2 = q.tool_calls?.slice(0, 5).map((c, i) => ({ id: String(c.id || `c${Date.now()}${i}`).slice(0, 100), type: "function" as const, function: { name: String(c.function?.name ?? "").slice(0, 60), arguments: String(typeof c.function?.arguments === "string" ? c.function.arguments : JSON.stringify(c.function?.arguments ?? {})).slice(0, 4000) } }));
    return { model: m.id, calls, message: { content: q.content ? clean(q.content) : null, ...(calls2?.length ? { tool_calls: calls2 } : {}) } };
  }
  throw new Busy(calls, Math.min(...all.map((m) => Math.max(0, (resting.get(m.id)?.until ?? 0) - Date.now()))) / 1000);
}
/** Some models think aloud or decorate. Only the answer is kept. */
const clean = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^\s*<\/?think>\s*/gi, "").trim().slice(0, 7900);
