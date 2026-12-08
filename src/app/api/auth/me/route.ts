import { currentUser, endSession, member } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { HttpError, route } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const GET = route(async () => { const u = await currentUser(); return { user: u && { name: u.name, email: u.email, ...(u.admin ? { admin: true } : {}) } }; });
/** Deletes the account. Sessions, connected logins, projects and chats go with it. */
export const DELETE = route(async () => {
  const u = await member(); if (u.admin) throw new HttpError(403, "An admin account cannot be deleted from the website.");
  await endSession(); await sql("DELETE FROM users WHERE id = $1", [u.id]);
});
