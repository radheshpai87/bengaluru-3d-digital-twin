import { NextResponse } from "next/server";
import { isProvider } from "@/lib/oauth";
import { currentUser } from "@/lib/server/auth";
import { clientIp, HttpError, limit } from "@/lib/server/http";
import { finish, OAuthError, origin } from "@/lib/server/oauth";
import { fault } from "@/lib/server/telemetry";

export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await params, go = (p: string) => NextResponse.redirect(origin(req) + p, 303);
  // Someone already signed in was connecting a login, so they go back to the map with the message.
  const fail = async (e: string) => go(`${(await currentUser().catch(() => null)) ? "/studio" : "/login"}?error=${e}`);
  if (!isProvider(id)) return fail("off");
  try { await limit(`oauth:${clientIp(req)}`, 60, 900); return go(await finish(req, id)); }
  catch (e) { if (e instanceof OAuthError) return fail(e.message); if (e instanceof HttpError) return fail(e.status === 403 ? "paused" : "busy"); console.error("social sign-in", id, e); fault("server", `sign-in with ${id}`, e); return fail("failed"); }
}
