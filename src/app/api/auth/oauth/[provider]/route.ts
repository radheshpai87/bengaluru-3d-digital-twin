import { NextResponse } from "next/server";
import { isProvider } from "@/lib/oauth";
import { clientIp, HttpError, limit } from "@/lib/server/http";
import { begin, OAuthError, origin } from "@/lib/server/oauth";

export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await params, fail = (e: string) => NextResponse.redirect(`${origin(req)}/login?error=${e}`, 303);
  if (!isProvider(id)) return fail("off");
  try { await limit(`oauth:${clientIp(req)}`, 60, 900); return NextResponse.redirect(await begin(req, id), 303); }
  catch (e) { if (e instanceof OAuthError) return fail(e.message); if (e instanceof HttpError) return fail("busy"); console.error("social sign-in start", e); return fail("failed"); }
}
