import { member } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, HttpError, limit, route } from "@/lib/server/http";
import { ProjectInput } from "@/lib/project";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const u = await member();
  return { projects: await sql("SELECT id, name, updated_at FROM projects WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 200", [u.id]) };
});

export const POST = route(async (req) => {
  const u = await member(); await limit(`projects:${u.id}`, 300, 600);
  const p = await body(req, ProjectInput);
  const [{ n }] = await sql<{ n: number }>("SELECT count(*)::int AS n FROM projects WHERE user_id = $1", [u.id]);
  if (n >= 200) throw new HttpError(409, "You have reached 200 projects. Delete one to save another.");
  const [row] = await sql("INSERT INTO projects (user_id, name, state) VALUES ($1, $2, $3::jsonb) RETURNING id, name", [u.id, p.name, JSON.stringify(p.state)]);
  return { project: row };
});
