import { z } from "zod";
import { admin } from "@/lib/server/auth";
import { sql } from "@/lib/server/db";
import { body, route } from "@/lib/server/http";

type Ctx = { params: Promise<{ id: string }> };
export const PUT = route(async (req, ctx: Ctx) => { await admin(); const { fixed } = await body(req, z.object({ fixed: z.boolean() })); await sql("UPDATE faults SET fixed_at = CASE WHEN $2 THEN now() END WHERE id = $1", [(await ctx.params).id, fixed]); });
