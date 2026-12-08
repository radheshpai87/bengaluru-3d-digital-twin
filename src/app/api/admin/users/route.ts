import { admin } from "@/lib/server/auth";
import { sql, TODAY } from "@/lib/server/db";
import { route } from "@/lib/server/http";

export const dynamic = "force-dynamic";
const SORT: Record<string, string> = { new: "u.created_at DESC", old: "u.created_at", seen: "u.seen_on DESC NULLS LAST, u.created_at DESC", projects: "projects DESC, u.created_at DESC", calls: "calls DESC, u.created_at DESC", ai: "ai DESC, u.created_at DESC", name: "lower(u.name)" }, SIZE = 25;
const SHOW: Record<string, string> = { all: "true", paused: "u.paused_at IS NOT NULL", admins: "u.role = 'admin'", active: "u.seen_on > (now() AT TIME ZONE 'Asia/Kolkata')::date - 7" };
/** Accounts, without what is inside their projects. */
export const GET = route(async (req) => {
  await admin(); const q = new URL(req.url).searchParams, text = (q.get("q") ?? "").trim().slice(0, 100), page = Math.max(0, Math.min(10_000, Math.floor(Number(q.get("page")) || 0))), pick = (o: Record<string, string>, k: string | null, d: string) => (k && Object.hasOwn(o, k) ? o[k] : o[d]);
  const where = `${pick(SHOW, q.get("show"), "all")} AND ($1 = '' OR u.name ILIKE $2 OR u.email ILIKE $2 OR u.id::text = $1)`, args = [text, `%${text.replace(/[\\%_]/g, "\\$&")}%`];
  const [[{ n }], users] = await Promise.all([sql<{ n: number }>(`SELECT count(*)::int AS n FROM users u WHERE ${where}`, args), sql(`SELECT u.id, u.name, u.email, u.role = 'admin' AS admin, u.created_at, u.seen_on::text AS seen_on, u.paused_at, u.password_hash IS NOT NULL AS password,
    ARRAY(SELECT provider FROM identities i WHERE i.user_id = u.id ORDER BY provider) AS logins, (SELECT count(*)::int FROM projects p WHERE p.user_id = u.id) AS projects, (SELECT count(*)::int FROM sessions s WHERE s.user_id = u.id AND s.expires_at > now()) AS sessions,
    (SELECT coalesce(sum(n), 0)::int FROM user_calls c WHERE c.user_id = u.id AND c.day > ${TODAY} - 30) AS calls, (SELECT coalesce(sum(n), 0)::int FROM user_calls c WHERE c.user_id = u.id AND c.kind = 'ai' AND c.day > ${TODAY} - 30) AS ai
    FROM users u WHERE ${where} ORDER BY ${pick(SORT, q.get("sort"), "new")}, u.id LIMIT ${SIZE} OFFSET ${page * SIZE}`, args)]);
  return { users, total: n, size: SIZE };
});
