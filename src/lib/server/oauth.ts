import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { provider, PROVIDERS, safeNext, type ProviderId } from "../oauth";
import { createSession, currentUser } from "./auth";
import { sql } from "./db";
import { settings } from "./settings";
import { count } from "./telemetry";

const COOKIE = "naksha_oauth", b64 = (n: number) => randomBytes(n).toString("base64url");
const keys = (id: ProviderId) => { const e = provider(id).env, client = process.env[`${e}_CLIENT_ID`]?.trim(), secret = process.env[`${e}_CLIENT_SECRET`]?.trim(); return client && secret ? { client, secret } : null; };
export const enabled = () => (Object.keys(PROVIDERS) as ProviderId[]).filter(keys);
/** Behind Docker or a proxy the request's own address is internal, so the public one comes from APP_URL. */
export const origin = (req: Request) => (process.env.APP_URL ? new URL(process.env.APP_URL).origin : new URL(req.url).origin);
const back = (req: Request, id: ProviderId) => `${origin(req)}/api/auth/oauth/${id}/callback`;

export class OAuthError extends Error {}
interface Flow { id: ProviderId; state: string; verifier: string; next: string; /** Signed-in account that asked to connect this login. */ link: string | null }

/** Step one: remember a secret in this browser, then hand over to the provider. */
export async function begin(req: Request, id: ProviderId) {
  const k = keys(id), p = provider(id), q = new URL(req.url).searchParams; if (!k) throw new OAuthError("off");
  const link = q.get("link") === "1" ? ((await currentUser())?.id ?? null) : null, f: Flow = { id, state: b64(24), verifier: b64(48), next: safeNext(q.get("next")), link };
  (await cookies()).set(COOKIE, Buffer.from(JSON.stringify(f)).toString("base64url"), { httpOnly: true, sameSite: "lax", secure: origin(req).startsWith("https://"), path: "/api/auth/oauth", maxAge: 600 });
  const u = new URL(p.authorize); for (const [a, b] of Object.entries({ client_id: k.client, redirect_uri: back(req, id), response_type: "code", scope: p.scope, state: f.state, ...p.params, ...(p.pkce ? { code_challenge: createHash("sha256").update(f.verifier).digest("base64url"), code_challenge_method: "S256" } : {}) })) u.searchParams.set(a, b); return u;
}

async function ask(url: string, init: RequestInit) {
  const r = await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12_000) }).catch(() => null), d = await r?.json().catch(() => null);
  if (!r?.ok || !d) { console.error("social sign-in:", new URL(url).host, "answered", r?.status ?? "nothing", d && typeof d === "object" && "error" in d ? JSON.stringify(d.error).slice(0, 200) : ""); throw new OAuthError("failed"); } return d;
}
/** Step two: the provider sent the browser back with a one-time code. Returns where to go next. */
export async function finish(req: Request, id: ProviderId): Promise<string> {
  const jar = await cookies(), raw = jar.get(COOKIE)?.value, q = new URL(req.url).searchParams, k = keys(id), p = provider(id); jar.set(COOKIE, "", { path: "/api/auth/oauth", maxAge: 0 }); if (!k) throw new OAuthError("off");
  let f: Flow | null = null; try { f = JSON.parse(Buffer.from(raw ?? "", "base64url").toString()); } catch { /* handled below */ }
  const a = Buffer.from(String(f?.state ?? "")), b = Buffer.from(q.get("state") ?? ""); if (!f || f.id !== id || !a.length || a.length !== b.length || !timingSafeEqual(a, b)) throw new OAuthError("expired");
  const code = q.get("code"); if (!code) throw new OAuthError(q.get("error")?.match(/denied|cancel/) ? "cancelled" : "failed");

  const t = await ask(p.token, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: back(req, id), client_id: k.client, client_secret: k.secret, ...(p.pkce ? { code_verifier: f.verifier } : {}) }) });
  if (typeof t.access_token !== "string") { console.error("social sign-in:", id, "gave no token", String(t.error ?? "")); throw new OAuthError("failed"); }
  const h = { headers: { Authorization: `Bearer ${t.access_token}`, Accept: "application/json", "User-Agent": "Naksha3D" } }, [me, mails] = await Promise.all([ask(p.profile, h), p.emails ? ask(p.emails, h) : undefined]);
  let who; try { who = p.read(me, Array.isArray(mails) ? mails : []); } catch { throw new OAuthError("failed"); }

  const [known] = await sql<{ user_id: string }>("SELECT user_id FROM identities WHERE provider = $1 AND subject = $2", [id, who.id]);
  if (f.link) {
    const u = await currentUser(); if (u?.id !== f.link) throw new OAuthError("expired"); if (known && known.user_id !== u.id) throw new OAuthError("taken");
    if (!known) { const r = await sql("INSERT INTO identities (provider, subject, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING user_id", [id, who.id, u.id]); if (!r.length) throw new OAuthError("taken"); } return f.next;
  }
  if (known) { await createSession(known.user_id, p.label); return f.next; }
  if (!(await settings()).signups) throw new OAuthError("closed");
  // A matching email never joins two accounts by itself: whoever registered that address here first may not own it.
  // One statement, so two tabs finishing together cannot leave an account with no way in.
  const [made] = await sql<{ user_id: string }>(`WITH u AS (INSERT INTO users (name, email) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id)
    INSERT INTO identities (provider, subject, user_id) SELECT $3, $4, id FROM u RETURNING user_id`, [who.name, who.email, id, who.id]);
  if (!made) throw new OAuthError("exists"); count("signup"); await createSession(made.user_id, p.label); return f.next;
}
