import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { admin, logged, signOutEverywhere } from "@/lib/server/auth";
import { sql, TODAY } from "@/lib/server/db";
import { body, HttpError, route } from "@/lib/server/http";
import { origin } from "@/lib/server/oauth";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
/** Admins cannot touch their own account or another admin's here. That is done on the server, with scripts/admin.sh. */
async function target(ctx: Ctx) {
  const by = await admin(), id = z.uuid().safeParse((await ctx.params).id); if (!id.success) throw new HttpError(404, "No such account");
  const [u] = await sql<{ id: string; role: string; password: boolean }>("SELECT id, role, password_hash IS NOT NULL AS password FROM users WHERE id = $1", [id.data]);
  if (!u) throw new HttpError(404, "No such account"); if (u.role === "admin") throw new HttpError(403, "Admin accounts can only be changed on the server."); return { by, u };
}
/** How often this account used each part of the app, day by day. Not what it asked for. */
export const GET = route(async (_req, ctx: Ctx) => {
  await admin(); const id = z.uuid().safeParse((await ctx.params).id); if (!id.success) throw new HttpError(404, "No such account");
  const [daily, kinds] = await Promise.all([sql(`SELECT d::date::text AS day, coalesce(sum(c.n), 0)::int AS n FROM generate_series(${TODAY} - 29, ${TODAY}, interval '1 day') d LEFT JOIN user_calls c ON c.day = d::date AND c.user_id = $1 GROUP BY 1 ORDER BY 1`, [id.data]), sql(`SELECT kind, sum(n)::int AS n FROM user_calls WHERE user_id = $1 AND day > ${TODAY} - 30 GROUP BY 1 ORDER BY 2 DESC`, [id.data])]); return { daily, kinds };
});
const Act = z.object({ do: z.enum(["pause", "resume", "signout", "reset"]) });
export const POST = route(async (req, ctx: Ctx) => {
  const { by, u } = await target(ctx), { do: act } = await body(req, Act);
  if (act === "pause") { await sql("UPDATE users SET paused_at = now() WHERE id = $1 AND role <> 'admin'", [u.id]); await signOutEverywhere(u.id); }
  if (act === "resume") await sql("UPDATE users SET paused_at = NULL WHERE id = $1", [u.id]);
  if (act === "signout") await signOutEverywhere(u.id);
  if (act === "reset" && !u.password) throw new HttpError(409, "This person signs in with another service, so there is no password to reset.");
  await logged(by, act, u.id);
  if (act !== "reset") return;
  const token = randomBytes(32).toString("base64url"); await sql("DELETE FROM password_resets WHERE user_id = $1", [u.id]); await sql("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '24 hours')", [createHash("sha256").update(token).digest("hex"), u.id]);
  return { link: `${origin(req)}/reset#${token}` }; // after the #, so it never reaches a server log
});
export const DELETE = route(async (_req, ctx: Ctx) => { const { by, u } = await target(ctx); await signOutEverywhere(u.id); await sql("DELETE FROM users WHERE id = $1 AND role <> 'admin'", [u.id]); await logged(by, "delete", u.id); });
