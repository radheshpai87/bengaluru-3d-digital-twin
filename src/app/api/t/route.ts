import { z } from "zod";
import { body, clientIp, route } from "@/lib/server/http";
import { count, fault, visitor } from "@/lib/server/telemetry";
import { ALLOWED } from "@/lib/telemetry";

export const dynamic = "force-dynamic";
const Input = z.object({ c: z.array(z.tuple([z.string().max(12), z.string().max(40)])).max(40).optional(), e: z.object({ m: z.string().max(300), s: z.string().max(1200), p: z.string().max(80) }).optional() });
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|curl|python|monitor/i;
// Kept in memory: a limit in the database would cost more than the counting does.
const recent = new Map<string, { n: number; until: number }>();
const calm = (ip: string) => { const now = Date.now(), r = recent.get(ip); if (recent.size > 5000) recent.clear(); if (!r || r.until < now) { recent.set(ip, { n: 1, until: now + 60_000 }); return true; } return ++r.n <= 60; };
const BROWSER: [string, RegExp][] = [["Edge", /Edg\//], ["Samsung Internet", /SamsungBrowser/], ["Opera", /OPR\//], ["Firefox", /Firefox\/|FxiOS/], ["Chrome", /Chrome\/|CriOS/], ["Safari", /Safari\//]], SYSTEM: [string, RegExp][] = [["Android", /Android/], ["iOS", /iPhone|iPad/], ["Windows", /Windows/], ["macOS", /Mac OS X/], ["Linux", /Linux/]];

/** Counts from the browser. Open to everyone, so it accepts a fixed list of names and nothing else. */
export const POST = route(async (req) => {
  const ua = req.headers.get("user-agent") ?? "", ip = clientIp(req); if (!ua || BOT.test(ua) || req.headers.get("dnt") === "1" || req.headers.get("sec-gpc") === "1" || !calm(ip)) return new Response(null, { status: 204 });
  const { c = [], e } = await body(req, Input, 8000), good = c.filter(([k, d]) => Object.hasOwn(ALLOWED, k) && ALLOWED[k](d));
  for (const [k, d] of good) count(k, d);
  if (good.some(([k]) => k === "view")) { const t = new Date(Date.now() + 330 * 60000); count("hour", `${t.getUTCDay()}-${t.getUTCHours()}`); } // weekday and hour in India, for the week chart
  if (good.some(([k]) => k === "view")) await visitor(ip, ua);
  if (e) { const x = new Error(e.m); x.stack = e.s; await fault("browser", e.p, x, `${BROWSER.find(([, r]) => r.test(ua))?.[0] ?? "Other"} on ${SYSTEM.find(([, r]) => r.test(ua))?.[0] ?? "other"}`); }
  return new Response(null, { status: 204 });
});
