import { z } from "zod";
import { ChatInput } from "@/lib/chats";
import { member } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, HttpError, limit, route } from "@/lib/server/http";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const MINE = "FROM projects p WHERE c.id = $1 AND p.id = c.project_id AND p.user_id = $2";
async function key(ctx: Ctx) { const u = await member(); await limit(`projects:${u.id}`, 300, 600); const id = z.uuid().safeParse((await ctx.params).id); if (!id.success) throw new HttpError(404, "Chat not found"); return [id.data, u.id]; }
const found = (r: unknown[]) => { if (!r[0]) throw new HttpError(404, "Chat not found"); return { chat: r[0] }; };
export const GET = route(async (_r, ctx: Ctx) => found(await sql("SELECT c.id, c.title, c.lines FROM chats c JOIN projects p ON p.id = c.project_id WHERE c.id = $1 AND p.user_id = $2", await key(ctx))));
export const PUT = route(async (req, ctx: Ctx) => { const k = await key(ctx), c = await body(req, ChatInput, 300_000); return found(await sql(`UPDATE chats c SET title = $3, lines = $4::jsonb, updated_at = now() ${MINE} RETURNING c.id, c.title`, [...k, c.title, JSON.stringify(c.lines)])); });
export const DELETE = route(async (_r, ctx: Ctx) => { found(await sql("DELETE FROM chats c USING projects p WHERE c.id = $1 AND p.id = c.project_id AND p.user_id = $2 RETURNING c.id", await key(ctx))); });
