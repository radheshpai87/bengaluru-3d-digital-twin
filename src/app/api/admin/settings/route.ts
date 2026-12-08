import { z } from "zod";
import { admin, logged } from "@/lib/server/auth";
import { body, route } from "@/lib/server/http";
import { change } from "@/lib/server/settings";
import { MODELS } from "@/lib/models";

const Input = z.object({ signups: z.boolean(), copilot: z.boolean(), notice: z.string().trim().max(200, "Keep the notice under 200 characters"), model: z.enum(["", ...MODELS.map((m) => m.id)]), daily: z.number().int().min(1).max(1000) }).partial().strict();
export const PUT = route(async (req) => { const by = await admin(), p = await body(req, Input), v = await change(p); await logged(by, "settings", null, Object.entries(p).map(([k, x]) => (k === "notice" ? (x ? "notice shown" : "notice removed") : k === "model" ? `first model ${x || "automatic"}` : k === "daily" ? `${x} copilot questions a day` : `${k} ${x ? "on" : "off"}`)).join(", ")); return { settings: v }; });
