import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";

export interface User { id: string; email: string; name: string }

const COOKIE = "naksha_session";
const DAYS = 14;
// Only the hash is stored, so a leaked database cannot be replayed as live sessions.
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await sql("DELETE FROM sessions WHERE expires_at < now()");
  await sql(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '${DAYS} days')`, [hash(token), userId]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_URL ?? "").startsWith("https://"),
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [u] = await sql<User>(
    "SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()",
    [hash(token)]);
  return u ?? null;
}

export async function endSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await sql("DELETE FROM sessions WHERE token_hash = $1", [hash(token)]);
  (await cookies()).delete(COOKIE);
}
