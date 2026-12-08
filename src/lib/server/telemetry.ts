import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomBytes } from "node:crypto";
import { box, scrub } from "../telemetry";
import { sql, TODAY } from "./db";

/** Counts are added up in memory and written every 10 seconds, so counting never slows a request down. */
const g = globalThis as { __nakshaCalls?: Map<string, number>; __nakshaOnline?: Map<string, number>; __nakshaRequest?: AsyncLocalStorage<{ user?: string }>; __nakshaCounts?: Map<string, number>; __nakshaFlush?: ReturnType<typeof setInterval> }, counts = (g.__nakshaCounts ??= new Map()), calls = (g.__nakshaCalls ??= new Map()), seen = (g.__nakshaOnline ??= new Map());
export function count(event: string, detail = "", n = 1) { const k = `${event}\n${detail}`; counts.set(k, (counts.get(k) ?? 0) + n); soon(); }
const soon = () => { if (!g.__nakshaFlush) { g.__nakshaFlush = setInterval(() => void flush(), 10_000); g.__nakshaFlush.unref?.(); } };
export const took = (what: string, ms: number) => count(`t:${what}`, String(box(ms)));
/** Which account a request belongs to. Filled in when the session is checked, read when the request ends. */
export const request = (g.__nakshaRequest ??= new AsyncLocalStorage<{ user?: string }>());
const KIND: [RegExp, string][] = [[/^\/tiles/, "map"], [/^\/api\/search/, "search"], [/^\/api\/(live|climate)/, "weather"], [/^\/api\/(projects|chats)/, "projects"], [/^\/api\/ai/, "copilot"]];
export function called(user: string, kind: string, n = 1) { const k = `${user}\n${kind}`; calls.set(k, (calls.get(k) ?? 0) + n); seen.set(user, Date.now()); soon(); }
/** Accounts that asked for something in the last five minutes. Kept in memory only. */
export function online() { const old = Date.now() - 300_000; for (const [k, t] of seen) if (t < old) seen.delete(k); return [...seen.keys()]; }
export async function flush() {
  if (calls.size) {
    const rows = [...calls].map(([k, n]) => [...k.split("\n"), n] as [string, string, number]); calls.clear(); // an account deleted meanwhile is left out by the join
    await sql(`INSERT INTO user_calls (day, user_id, kind, n) SELECT ${TODAY}, u.id, k, c FROM unnest($1::uuid[], $2::text[], $3::int[]) AS t(i, k, c) JOIN users u ON u.id = t.i ON CONFLICT (user_id, day, kind) DO UPDATE SET n = user_calls.n + excluded.n`, [rows.map((r) => r[0]), rows.map((r) => r[1]), rows.map((r) => r[2])]).catch((e) => console.error("calls:", e.message));
  }
  if (!counts.size) return; const rows = [...counts].map(([k, n]) => [...k.split("\n"), n] as [string, string, number]); counts.clear();
  await sql(`INSERT INTO usage_daily (day, event, detail, n) SELECT ${TODAY}, e, d, c FROM unnest($1::text[], $2::text[], $3::bigint[]) AS t(e, d, c) ON CONFLICT (day, event, detail) DO UPDATE SET n = usage_daily.n + excluded.n`, [rows.map((r) => r[0]), rows.map((r) => r[1]), rows.map((r) => r[2])])
    .catch((e) => { console.error("counts:", e.message); });
}
/** How long one of our own addresses took, and whether it failed. Addresses are grouped, so no project or person shows. */
export function answered(path: string, status: number, ms: number, user?: string) {
  const kind = user && KIND.find(([x]) => x.test(path))?.[1]; if (kind) called(user, kind);
  if (/^\/api\/(health|t|admin)(\/|$)/.test(path)) return; const p = path.replace(/^(\/api\/(?:projects|chats))\/.*/, "$1/[id]").replace(/^\/tiles\/.*/, "/tiles"); count(`api:${p}`, String(box(ms))); if (status >= 500) count(`bad:${p}`, String(status));
}
export async function fault(source: "server" | "browser", place: string, e: unknown, browser = "") {
  const x = e instanceof Error ? e : new Error(String(e)), m = scrub(source === "server" ? `${x.name}: ${x.message}` : x.message), at = scrub(place.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "/[id]"), 80), id = createHash("sha256").update(`${source}\n${at}\n${m.replace(/\d+/g, "#")}`).digest("hex").slice(0, 16);
  count("fault", source);
  // At most 500 different ones are kept. One that comes back after being marked fixed is open again.
  await sql(`INSERT INTO faults (id, source, place, message, stack, browser) SELECT $1, $2, $3, $4, $5, $6 WHERE (SELECT count(*) FROM faults) < 500 OR EXISTS (SELECT 1 FROM faults WHERE id = $1)
    ON CONFLICT (id) DO UPDATE SET n = faults.n + 1, last_at = now(), fixed_at = NULL, stack = excluded.stack, browser = excluded.browser`, [id, source, at, m, scrub(x.stack, 1200), browser.slice(0, 60)]).catch((z) => console.error("faults:", z.message));
}
let salt: { day: string; salt: string } | undefined;
/** Count a visitor once a day. The code mixes their address with a random value that is thrown away at midnight, so it cannot be turned back or followed into the next day. */
export async function visitor(ip: string, agent: string) {
  const [{ day }] = await sql<{ day: string }>(`SELECT ${TODAY}::text AS day`);
  if (salt?.day !== day) { await sql("INSERT INTO visit_salt (day, salt) VALUES ($1::date, $2) ON CONFLICT DO NOTHING", [day, randomBytes(24).toString("hex")]); const [r] = await sql<{ salt: string }>("SELECT salt FROM visit_salt WHERE day = $1::date", [day]); salt = { day, salt: r.salt }; }
  const who = createHash("sha256").update(`${salt.salt}\n${ip}\n${agent}`).digest("hex").slice(0, 24);
  if ((await sql("INSERT INTO visit_seen (day, who) VALUES ($1::date, $2) ON CONFLICT DO NOTHING RETURNING who", [day, who])).length) count("visitor");
}
