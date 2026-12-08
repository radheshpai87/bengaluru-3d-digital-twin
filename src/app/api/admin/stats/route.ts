import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { admin } from "@/lib/server/auth";
import { sql, TODAY } from "@/lib/server/db";
import { TILES } from "@/lib/server/files";
import { route } from "@/lib/server/http";
import { ready, state } from "@/lib/server/llm";
import { enabled } from "@/lib/server/oauth";
import { settings } from "@/lib/server/settings";
import { flush, online } from "@/lib/server/telemetry";

export const dynamic = "force-dynamic";
const FILES = ["bengaluru.pmtiles", "terrain.pmtiles", "ground.pmtiles", "analysis.pmtiles", "traffic.pmtiles", "pipes.pmtiles"];
/** Everything on the panel except the list of accounts. */
export const GET = route(async (req) => {
  await admin(); await flush(); const days = [7, 30, 90].includes(Number(new URL(req.url).searchParams.get("days"))) ? Number(new URL(req.url).searchParams.get("days")) : 30;
  const calls = sql<{ day: string; ai: number; other: number }>(`SELECT d::date::text AS day, coalesce(sum(n) FILTER (WHERE kind = 'ai'), 0)::int AS ai, coalesce(sum(n) FILTER (WHERE kind <> 'ai'), 0)::int AS other FROM generate_series(${TODAY} - ${days - 1}, ${TODAY}, interval '1 day') d LEFT JOIN user_calls c ON c.day = d::date GROUP BY 1 ORDER BY 1`), top = sql(`SELECT u.id, u.name, u.email, sum(c.n)::int AS calls, coalesce(sum(c.n) FILTER (WHERE c.kind = 'ai'), 0)::int AS ai FROM user_calls c JOIN users u ON u.id = c.user_id WHERE c.day > ${TODAY} - ${days} GROUP BY u.id ORDER BY calls DESC LIMIT 6`), recent = sql("SELECT u.id, u.name, u.email, u.created_at, u.password_hash IS NOT NULL AS password, ARRAY(SELECT provider FROM identities i WHERE i.user_id = u.id) AS logins FROM users u ORDER BY u.created_at DESC LIMIT 6");
  const [daily, totals, before, joined, [t], faults, log, [db], v, built, sizes] = await Promise.all([
    sql<{ day: string; event: string; n: number }>(`SELECT d::date::text AS day, e AS event, coalesce(u.n, 0)::int AS n FROM generate_series(${TODAY} - ${days - 1}, ${TODAY}, interval '1 day') d CROSS JOIN unnest(ARRAY['visitor', 'active', 'view']) e LEFT JOIN (SELECT day, event, sum(n) AS n FROM usage_daily WHERE event IN ('visitor', 'active', 'view') GROUP BY 1, 2) u ON u.day = d::date AND u.event = e ORDER BY 1`),
    sql<{ event: string; detail: string; n: number }>(`SELECT event, detail, sum(n)::int AS n FROM usage_daily WHERE day > ${TODAY} - ${days} GROUP BY 1, 2`),
    sql<{ event: string; n: number }>(`SELECT event, sum(n)::int AS n FROM usage_daily WHERE day <= ${TODAY} - ${days} AND day > ${TODAY} - ${days * 2} AND event IN ('visitor', 'view', 'active') GROUP BY 1`),
    sql<{ day: string; n: number }>(`SELECT d::date::text AS day, (SELECT count(*)::int FROM users WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = d::date) AS n FROM generate_series(${TODAY} - ${days - 1}, ${TODAY}, interval '1 day') d ORDER BY 1`),
    sql<Record<string, number | string | null>>(`SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM users WHERE seen_on > ${TODAY} - 7) AS week, (SELECT count(*)::int FROM users WHERE paused_at IS NOT NULL) AS paused, (SELECT count(*)::int FROM users WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date <= ${TODAY} - ${days} AND (created_at AT TIME ZONE 'Asia/Kolkata')::date > ${TODAY} - ${days * 2}) AS joined_before, (SELECT count(*)::int FROM projects) AS projects, (SELECT count(*)::int FROM sessions WHERE expires_at > now()) AS sessions, (SELECT min(day)::text FROM usage_daily) AS since`),
    sql("SELECT id, source, place, message, stack, browser, n, first_at, last_at, fixed_at FROM faults ORDER BY fixed_at IS NOT NULL, last_at DESC LIMIT 100"),
    sql("SELECT l.id::text, l.at, a.name AS by, l.action, l.target, t.name AS target_name, l.detail FROM admin_log l LEFT JOIN users a ON a.id = l.admin_id LEFT JOIN users t ON t.id = l.target ORDER BY l.id DESC LIMIT 50"),
    sql<{ bytes: string; version: string }>("SELECT pg_database_size(current_database())::text AS bytes, split_part(current_setting('server_version'), ' ', 1) AS version"),
    settings(), readFile(path.join(TILES, "meta.json"), "utf8").then((x) => (JSON.parse(x) as { built: string }).built).catch(() => null),
    Promise.all(FILES.map((f) => stat(path.join(TILES, f)).then((s) => s.size).catch(() => 0))),
  ]);
  return { calls: await calls, top: await top, recent: await recent, online: online().length, models: state(), days, daily, joined, totals, before, sum: t, faults, log, settings: v, system: { version: process.env.NAKSHA_VERSION || null, node: process.versions.node, postgres: db.version, uptime: Math.round(process.uptime()), memory: process.memoryUsage().rss, database: Number(db.bytes), map: sizes.reduce((a, b) => a + b, 0), built, copilot: ready().length > 0, logins: enabled(), address: process.env.APP_URL ?? null } };
});
