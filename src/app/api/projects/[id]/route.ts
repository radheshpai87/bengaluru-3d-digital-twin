import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, HttpError, route } from "@/lib/server/http";
import { ProjectInput } from "@/lib/project";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

/** Every query is scoped to the owner, so another account's id behaves like a missing one. */
async function owned(ctx: Ctx) {
  const u = await currentUser();
  if (!u) throw new HttpError(401, "Sign in to open this project.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) throw new HttpError(404, "Project not found");
  return [id.data, u.id];
}
const found = (rows: unknown[]) => { if (!rows[0]) throw new HttpError(404, "Project not found"); return { project: rows[0] }; };

export const GET = route(async (_req, ctx: Ctx) => found(await sql("SELECT id, name, state, updated_at FROM projects WHERE id = $1 AND user_id = $2", await owned(ctx))));

export const PUT = route(async (req, ctx: Ctx) => {
  const key = await owned(ctx);
  const p = await body(req, ProjectInput);
  return found(await sql("UPDATE projects SET name = $3, state = $4::jsonb, updated_at = now() WHERE id = $1 AND user_id = $2 RETURNING id, name, updated_at", [...key, p.name, JSON.stringify(p.state)]));
});

export const DELETE = route(async (_req, ctx: Ctx) => found(await sql("DELETE FROM projects WHERE id = $1 AND user_id = $2 RETURNING id", await owned(ctx))));
