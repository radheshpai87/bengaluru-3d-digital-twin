import { sql } from "@/lib/server/db";
import { route } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const GET = route(async () => { await sql("SELECT 1"); return { ok: true }; });
