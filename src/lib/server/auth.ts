import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { sql, TODAY } from "./db";
import { HttpError } from "./http";
import { count } from "./telemetry";

export interface User { id: string; /** Null when a social login gives no verified address. */ email: string | null; name: string; admin: boolean }

const COOKIE = "naksha_session";
const DAYS = 14;
// Only the hash is stored, so a leaked database cannot be replayed as live sessions.
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export const PAUSED = "This account has been paused. Contact the person who runs this site.";
/** `by` is how they signed in, for the daily totals. Refuses an account that has been paused. */
export async function createSession(userId: string, by: string) {
  const token = randomBytes(32).toString("base64url");
  await sql("DELETE FROM sessions WHERE expires_at < now()");
  const [ok] = await sql(`INSERT INTO sessions (token_hash, user_id, expires_at) SELECT $1, id, now() + interval '${DAYS} days' FROM users WHERE id = $2 AND paused_at IS NULL RETURNING user_id`, [hash(token), userId]);
  if (!ok) throw new HttpError(403, PAUSED);
  count("signin", by);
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
  const [u] = await sql<User & { today: boolean }>(
    `SELECT u.id, u.email, u.name, u.role = 'admin' AS admin, u.seen_on IS NOT DISTINCT FROM ${TODAY} AS today FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.paused_at IS NULL`,
    [hash(token)]);
  if (!u) return null;
  // Only the day is kept, not the time. The update succeeds once a day per person, so it can be counted.
  if (!u.today && (await sql(`UPDATE users SET seen_on = ${TODAY} WHERE id = $1 AND seen_on IS DISTINCT FROM ${TODAY} RETURNING id`, [u.id])).length) count("active");
  return { id: u.id, email: u.email, name: u.name, admin: u.admin };
}

/** Admin work needs a sign-in from the last 12 hours, so a session left open somewhere cannot be used for it. */
export async function adminState(): Promise<{ user: User; fresh: boolean } | null> {
  const u = await currentUser(), token = (await cookies()).get(COOKIE)?.value;
  if (!u?.admin || !token) return null;
  const [s] = await sql<{ fresh: boolean }>("SELECT created_at > now() - interval '12 hours' AS fresh FROM sessions WHERE token_hash = $1", [hash(token)]);
  return { user: u, fresh: !!s?.fresh };
}
/** Every admin request starts here. To anyone else the address does not exist. */
export async function admin(): Promise<User> {
  const a = await adminState();
  if (!a) throw new HttpError(404, "Not found");
  if (!a.fresh) throw new HttpError(403, "Sign in again to use the admin panel.");
  return a.user;
}
/** Write down what an admin did. Accounts are kept by ID, so a deleted person's name does not live on here. */
export const logged = (by: User, action: string, target: string | null = null, detail = "") => sql("INSERT INTO admin_log (admin_id, action, target, detail) VALUES ($1, $2, $3, $4)", [by.id, action, target, detail]);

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

/** End every session of one account now, without waiting for the 30 seconds above. */
export async function signOutEverywhere(userId: string) { await sql("DELETE FROM sessions WHERE user_id = $1", [userId]); good.clear(); }

export async function endSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) good.delete(hash(token));
  if (token) await sql("DELETE FROM sessions WHERE token_hash = $1", [hash(token)]);
  (await cookies()).delete(COOKIE);
}
