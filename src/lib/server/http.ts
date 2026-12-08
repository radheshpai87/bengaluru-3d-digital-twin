import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { sql } from "./db";
import { answered, fault, request } from "./telemetry";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Answers can hold someone's own data, so no browser, proxy or CDN may keep a copy. */
const PRIVATE = { "Cache-Control": "private, no-store" };
/** Wraps a route so expected errors become clean JSON and unexpected ones never leak details. */
export function route<A extends unknown[]>(fn: (req: Request, ...a: A) => Promise<unknown>) {
  const run = async (req: Request, ...a: A) => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) sameOrigin(req);
      const out = await fn(req, ...a);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true }, { headers: PRIVATE });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: e.issues[0] && !["invalid_type", "invalid_union", "invalid_value", "unrecognized_keys", "invalid_key"].includes(e.issues[0].code) && !/^(Too (small|big)|Invalid)/.test(e.issues[0].message) ? e.issues[0].message : "Some details are missing or not valid." }, { status: 400 });
      if (req.signal.aborted || (e as { code?: string })?.code === "ECONNRESET") return new Response(null, { status: 499 }); // they left before the request arrived: not an error of ours
      console.error(req.method, new URL(req.url).pathname, e);
      fault("server", `${req.method} ${new URL(req.url).pathname}`, e);
      return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
  return (req: Request, ...a: A) => timed(req, () => run(req, ...a));
}

/** Runs a request, then counts how long it took and whose it was. */
export const timed = (req: Request, f: () => Promise<Response>) => { const who: { user?: string } = {}; return request.run(who, async () => { const t = performance.now(), res = await f(); answered(new URL(req.url).pathname, res.status, performance.now() - t, who.user); return res; }); };

/** Blocks cross-site form posts (CSRF) on top of SameSite cookies. The address to compare with is our own setting, never a header the sender can write. */
const HOME = process.env.APP_URL && URL.canParse(process.env.APP_URL) ? new URL(process.env.APP_URL).host : null;
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== (HOME ?? req.headers.get("host"))) throw new HttpError(403, "Request blocked: wrong origin");
}

export async function body<T>(req: Request, schema: ZodType<T>, maxBytes = 200_000): Promise<T> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request is too large");
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new HttpError(400, "Request is not valid JSON"); }
  return schema.parse(json);
}

/** Only trusts X-Forwarded-For when TRUST_PROXY says a proxy sets it. */
export function clientIp(req: Request) {
  return process.env.TRUST_PROXY === "1" ? req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown" : "local";
}

export async function limit(key: string, max: number, seconds: number) {
  const [r] = await sql<{ hits: number }>(
    `INSERT INTO rate_limits (key, hits, resets_at) VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN rate_limits.resets_at < now() THEN 1 ELSE rate_limits.hits + 1 END,
       resets_at = CASE WHEN rate_limits.resets_at < now() THEN now() + make_interval(secs => $2) ELSE rate_limits.resets_at END
     RETURNING hits`, [key, seconds]);
  if (r.hits > max) throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.");
}

/** Shared response cache, so many visitors cost the upstream service one request. */
export async function cached<T>(key: string, seconds: number, load: () => Promise<T>): Promise<T> {
  const [hit] = await sql<{ body: T }>("SELECT body FROM api_cache WHERE key = $1 AND expires_at > now()", [key]);
  if (hit) return hit.body;
  const fresh = await load();
  await sql(
    `INSERT INTO api_cache (key, body, expires_at) VALUES ($1, $2::jsonb, now() + make_interval(secs => $3))
     ON CONFLICT (key) DO UPDATE SET body = excluded.body, expires_at = excluded.expires_at`, [key, JSON.stringify(fresh), seconds]);
  return fresh;
}

export async function upstream<T>(url: string, init?: RequestInit, name = "data service"): Promise<T> {
  let res: Response;
  try { res = await fetch(url, { ...init, signal: AbortSignal.timeout(12_000), cache: "no-store" }); }
  catch { throw new HttpError(502, `The ${name} did not respond`); }
  if (!res.ok) throw new HttpError(502, `The ${name} returned an error (${res.status})`);
  return res.json() as Promise<T>;
}
