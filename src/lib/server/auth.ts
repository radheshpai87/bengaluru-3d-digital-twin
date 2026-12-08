import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";
import { HttpError } from "./http";

export interface User { id: string; /** Null when a social login gives no verified address. */ email: string | null; name: string }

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

/** The signed-in person, or a 401. Every map, weather and search request goes through this or signedIn(). */
export async function member(): Promise<User> {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Your session has ended. Please sign in again.");
  return u;
}

// One screen of map is dozens of file reads, so a good session is remembered for 30 seconds.
const good = new Map<string, number>();
export async function signedIn() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const h = hash(token), now = Date.now();
  if ((good.get(h) ?? 0) > now) return true;
  if (!(await currentUser())) { good.delete(h); return false; }
  if (good.size > 5000) good.clear();
  good.set(h, now + 30_000);
  return true;
}

export async function endSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) good.delete(hash(token));
  if (token) await sql("DELETE FROM sessions WHERE token_hash = $1", [hash(token)]);
  (await cookies()).delete(COOKIE);
}
