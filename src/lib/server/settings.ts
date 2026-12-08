import "server-only";
import { sql } from "./db";

/** Switches an admin can change while the site runs. Read at most every 10 seconds. */
export interface Settings { /** New accounts can be made. */ signups: boolean; copilot: boolean; /** Shown to everyone on the map. Empty for none. */ notice: string; /** The AI model that is asked first, or empty for the built-in order. */ model: string; /** Copilot questions one account may ask in a day. */ daily: number }
const BASE: Settings = { signups: true, copilot: true, notice: "", model: "", daily: 60 };
let kept: { at: number; v: Settings } | undefined;
export async function settings(): Promise<Settings> {
  if (kept && Date.now() - kept.at < 10_000) return kept.v;
  const rows = await sql<{ key: string; value: never }>("SELECT key, value FROM settings"), v = { ...BASE, ...Object.fromEntries(rows.filter((r) => Object.hasOwn(BASE, r.key)).map((r) => [r.key, r.value])) };
  kept = { at: Date.now(), v }; return v;
}
export async function change(p: Partial<Settings>) { for (const [k, v] of Object.entries(p)) await sql("INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value", [k, JSON.stringify(v)]); kept = undefined; return settings(); }
