import { z } from "zod";
import { ChatInput } from "@/lib/chats";
import { member } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, HttpError, limit, route } from "@/lib/server/http";

export const dynamic = "force-dynamic";
/** Chats belong to a project, and through it to a person. */
async function own(project: unknown, user: string) { const id = z.uuid().safeParse(project); if (!id.success || !(await sql("SELECT 1 FROM projects WHERE id = $1 AND user_id = $2", [id.data, user])).length) throw new HttpError(404, "Project not found"); return id.data; }
export const GET = route(async (req) => { const u = await member(), p = await own(new URL(req.url).searchParams.get("project"), u.id); return { chats: await sql("SELECT id, title, updated_at FROM chats WHERE project_id = $1 ORDER BY updated_at DESC LIMIT 50", [p]) }; });
export const POST = route(async (req) => {
  const u = await member(); await limit(`projects:${u.id}`, 300, 600); const c = await body(req, ChatInput.extend({ project: z.string() }), 300_000), p = await own(c.project, u.id), [{ n }] = await sql<{ n: number }>("SELECT count(*)::int AS n FROM chats WHERE project_id = $1", [p]);
  if (n >= 50) throw new HttpError(409, "This project already has 50 chats. Delete one to save another."); const [row] = await sql("INSERT INTO chats (project_id, title, lines) VALUES ($1, $2, $3::jsonb) RETURNING id, title", [p, c.title, JSON.stringify(c.lines)]); return { chat: row };
});
