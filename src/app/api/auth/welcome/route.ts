import { z } from "zod";
import { anyUser, signOutEverywhere } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, HttpError, limit, route } from "@/lib/server/http";
import { hashPassword, verifyPassword } from "@/lib/server/password";

const Input = z.object({ email: z.email("Enter a valid email address").max(200).transform((e) => e.toLowerCase()), password: z.string().min(12, "Use at least 12 characters for this password").max(200) });
/** First sign-in with a password someone else made: replace it, and the email, before anything else opens. */
export const POST = route(async (req) => {
  const u = await anyUser(); if (!u?.temp) throw new HttpError(404, "Not found"); await limit(`welcome:${u.id}`, 20, 900);
  const { email, password } = await body(req, Input), [now] = await sql<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [u.id]);
  if (await verifyPassword(password, now.password_hash)) throw new HttpError(400, "Choose a password that is different from the temporary one.");
  const [taken] = await sql("SELECT 1 FROM users WHERE email = $1 AND id <> $2", [email, u.id]); if (taken) throw new HttpError(409, "Another account already uses this email.");
  await sql("UPDATE users SET email = $2, password_hash = $3, temp_until = NULL WHERE id = $1", [u.id, email, await hashPassword(password)]); await signOutEverywhere(u.id, true);
  return { admin: u.admin };
});
