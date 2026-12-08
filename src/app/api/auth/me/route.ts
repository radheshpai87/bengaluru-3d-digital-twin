import { currentUser, endSession, member } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { route } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const GET = route(async () => ({ user: await currentUser() }));
/** Deletes the account. Sessions, connected logins and projects go with it. */
export const DELETE = route(async () => { const u = await member(); await endSession(); await sql("DELETE FROM users WHERE id = $1", [u.id]); });
