import { z } from "zod";
import { createSession } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, clientIp, HttpError, limit, route } from "@/lib/server/http";
import { hashPassword, verifyPassword } from "@/lib/server/password";

const Input = z.object({ email: z.string().max(200).transform((e) => e.trim().toLowerCase()), password: z.string().min(1).max(200) });
// Compared against when the email is unknown, so response time does not reveal who has an account.
let decoy: Promise<string> | undefined;

export const POST = route(async (req) => {
  const { email, password } = await body(req, Input);
  await limit(`login:${email}`, 8, 900);
  await limit(`login-ip:${clientIp(req)}`, 60, 900);
  const [u] = await sql<{ id: string; name: string; password_hash: string | null }>("SELECT id, name, password_hash FROM users WHERE email = $1", [email]);
  const ok = await verifyPassword(password, u?.password_hash ?? (await (decoy ??= hashPassword("decoy"))));
  if (!u?.password_hash || !ok) throw new HttpError(401, "Email or password is incorrect.");
  await sql("DELETE FROM rate_limits WHERE key = $1", [`login:${email}`]);
  await createSession(u.id);
  return { user: { id: u.id, name: u.name, email } };
});
