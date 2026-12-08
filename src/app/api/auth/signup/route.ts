import { z } from "zod";
import { createSession } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, clientIp, HttpError, limit, route } from "@/lib/server/http";
import { hashPassword } from "@/lib/server/password";
import { settings } from "@/lib/server/settings";
import { count } from "@/lib/server/telemetry";

const Input = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.email("Enter a valid email address").max(200).transform((e) => e.toLowerCase()),
  password: z.string().min(10, "Use at least 10 characters for your password").max(200),
});

export const POST = route(async (req) => {
  const { name, email, password } = await body(req, Input);
  await limit(`signup:${clientIp(req)}`, 20, 3600);
  if (!(await settings()).signups) throw new HttpError(403, "New accounts are closed for now.");
  const rows = await sql<{ id: string }>(
    "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id",
    [name, email, await hashPassword(password)]);
  if (!rows[0]) throw new HttpError(409, "An account with this email already exists. Try signing in.");
  count("signup"); await createSession(rows[0].id, "Password");
  return { user: { id: rows[0].id, name, email, admin: false } };
});
