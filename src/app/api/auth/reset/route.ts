import { createHash } from "node:crypto";
import { z } from "zod";
import { signOutEverywhere } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, clientIp, HttpError, limit, route } from "@/lib/server/http";
import { hashPassword } from "@/lib/server/password";

const Input = z.object({ token: z.string().min(20).max(100), password: z.string().min(10, "Use at least 10 characters for your password").max(200) });
/** Sets a new password with a one-time link made by an admin. Every open session of that account ends. */
export const POST = route(async (req) => {
  await limit(`reset:${clientIp(req)}`, 20, 900);
  const { token, password } = await body(req, Input), h = await hashPassword(password);
  const [r] = await sql<{ user_id: string }>("DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id", [createHash("sha256").update(token).digest("hex")]);
  if (!r) throw new HttpError(410, "This link has been used or has expired. Ask for a new one.");
  await sql("UPDATE users SET password_hash = $2 WHERE id = $1", [r.user_id, h]); await sql("DELETE FROM password_resets WHERE user_id = $1", [r.user_id]); await signOutEverywhere(r.user_id);
});
