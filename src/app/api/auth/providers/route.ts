import { member } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { route } from "@/lib/server/http";
import { enabled } from "@/lib/server/oauth";

export const dynamic = "force-dynamic";
/** Social logins this server offers, and the ones this account has connected. */
export const GET = route(async () => { const u = await member(); return { enabled: enabled(), connected: (await sql<{ provider: string }>("SELECT provider FROM identities WHERE user_id = $1", [u.id])).map((r) => r.provider) }; });
