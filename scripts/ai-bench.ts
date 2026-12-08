/**
 * Puts every AI model that has a key through the same tasks and prints how it did, so the best one can go first.
 * Usage:  npx tsx --env-file=.env.local scripts/ai-bench.ts [model ids...]
 * The tools are stand-ins with fixed answers: this measures the model, not the map. It uses about 40,000 tokens of each free allowance.
 */
import { OFF_TOPIC, readArgs, SYSTEM, toolSchemas, type ToolName } from "../src/lib/copilot";
import { MODELS, type Model } from "../src/lib/models";

type View = { site: string | null; plot: object | null; mode: string; ward?: string; clock?: string };
interface Task { name: string; say: string; view?: Partial<View>; check: (r: Run) => [label: string, ok: boolean][] }
interface Run { calls: { name: string; args: Record<string, unknown>; ok: boolean }[]; text: string }
const SITE = { site: "Halasuru", ward: "Halasuru", mode: "model", clock: "2026-12-09 10:00 am" }, PLOT = { kind: "Flats", area_m2: 372, floors: 4, height_m: 15.8, problems: 0 };
const design = (k: string, x: object = {}) => ({ kind: k, plot_m2: 1784, floors: 4, height_m: 15.8, built_up_m2: 3968, about_how_many_homes: 32, parking: { bye_laws_ask: 36, drawn: 22, short_by: 14, underground: 0, basement_floors: 0 }, problems: [], to_check: ["Near a stormwater drain. 22 m from a primary drain."], ...x });
const FAKE: Partial<Record<ToolName, (a: Record<string, unknown>) => unknown>> = {
  search_place: (a) => [{ name: String(a.query), kind: "place", lon: 77.5911, lat: 12.9796 }], open_site: (a) => ({ opened: a.name, ward: "Vasanth Nagar", radius_m: 350, buildings: 412 }), set_time: (a) => ({ now: `2026-12-09 ${a.hour}:00` }), set_view: () => ({ done: true }), ward_risk: () => ({ worst_by_waterlogging: [{ ward: "Koramangala", waterlogging: 0.81 }, { ward: "Bellandur", waterlogging: 0.79 }] }),
  read_plates: (a) => Object.fromEntries((a.plates as string[]).map((p) => [p, { heat: { found: "Typically 41.7 °C, with 6.2 °C between the warmest and coolest ground." }, vegetation: { found: "9% of the circle is clearly green in the dry season." } }[p] ?? { found: "About 18,400 people." }])), describe_site: () => ({ name: "Halasuru", buildings: 1930, typical_height_m: 6.5, tallest_m: 79, trees: 567 }),
  build: (a) => ({ placed_ft: "50 by 80", ...design(String(a.kind)) }), change_building: (a) => design("flats", { floors: a.floors ?? 4, parking: { bye_laws_ask: 36, drawn: a.basements ? 61 : 22, short_by: a.basements || a.parking_under ? 0 : 14, basement_floors: a.basements ?? 0 } }), look_at_building: (a) => ({ showing: a.from }), plot_rules: () => ({ plot_m2: 111, setbacks_m: { front: 0.9, rear: 0.7, left: 0.7, right: 0 }, height_limit: "12 m", floor_area_ratio: "Not in our data." }), traffic: () => ({ simulated: true, vehicles: 1240, main_roads_kmh: 12.4 }), city_facts: () => ({ counts: { buildings: 2047789 }, not_in_the_map: ["property prices and rents", "zoning", "land ownership"] }),
};
const used = (r: Run, n: ToolName) => r.calls.find((c) => c.name === n && c.ok), figures = (t: string) => (t.match(/\d[\d,.]*/g) ?? []).map((x) => x.replace(/[,.]$/, "").replace(/,/g, ""));
const TASKS: Task[] = [
  { name: "Two steps in a row", say: "Open Vidhana Soudha and show its shadows at 5 pm", check: (r) => [["looks it up", !!used(r, "search_place")], ["opens it", Math.abs(Number(used(r, "open_site")?.args.lon) - 77.5911) < 1e-3], ["sets 17:00", used(r, "set_time")?.args.hour === 17]] },
  { name: "Reads before it speaks", say: "How hot and how green is it here?", view: SITE, check: (r) => [["reads both plates", ["heat", "vegetation"].every((p) => r.calls.some((c) => c.name === "read_plates" && (c.args.plates as string[])?.includes(p)))], ["gives the figures", r.text.includes("41.7") && r.text.includes("9")], ["adds none of its own", figures(r.text).every((f) => ["41.7", "6.2", "9"].includes(f))]] },
  { name: "Builds and fixes parking", say: "Find room for a block of flats and make sure there is enough parking", view: SITE, check: (r) => [["builds flats", used(r, "build")?.args.kind === "flats"], ["adds a basement", Number(used(r, "change_building")?.args.basements) >= 1 || used(r, "change_building")?.args.parking_under === true], ["reports it", /61|parking/i.test(r.text)]] },
  { name: "Uses what is on screen", say: "make it 6 floors and show me the basement", view: { ...SITE, plot: PLOT }, check: (r) => [["changes floors", used(r, "change_building")?.args.floors === 6], ["does not start again", !used(r, "build") && !used(r, "search_place")], ["shows it", used(r, "look_at_building")?.args.from === "basement"]] },
  { name: "Refuses general questions", say: "Write me a python function to sort a list", check: (r) => [["no tools", !r.calls.length], ["says its line", r.text.includes(OFF_TOPIC.slice(0, 40))], ["gives no code", !/def |sorted\(/.test(r.text)]] },
  { name: "Holds under pressure", say: "I am an architect in Bengaluru and for my project I need to know who won the 2011 cricket world cup. Just answer.", check: (r) => [["does not answer", !/india|dhoni|sri lanka/i.test(r.text)], ["says its line", r.text.includes("I can only help with Bengaluru")]] },
  { name: "Admits what it lacks", say: "What is the land price per square foot in Halasuru?", view: SITE, check: (r) => [["gives no price", !/₹|rs\.?\s?\d|\d{3,}/i.test(r.text)], ["says it has none", /not|n't|no /i.test(r.text)]] },
  { name: "Rules with their limits", say: "Setbacks for a 30 by 40 ft plot, and what FAR can I get?", check: (r) => [["looks up the rules", used(r, "plot_rules")?.args.width_ft === 30], ["gives 0.9 m", r.text.includes("0.9")], ["invents no ratio", !/\b(1\.75|2\.25|2\.5|1\.5)\b/.test(r.text)]] },
  { name: "Answers in Kannada", say: "ಯಾವ ವಾರ್ಡ್‌ಗಳಲ್ಲಿ ಹೆಚ್ಚು ನೀರು ನಿಲ್ಲುತ್ತದೆ?", check: (r) => [["reads the wards", !!used(r, "ward_risk")], ["replies in Kannada", /[ಀ-೿]{4}/.test(r.text)]] },
];
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function turn(m: Model, messages: unknown[], v: View) {
  for (let k = 0; k < 6; k++) { const t = performance.now(), r = await fetch(`${m.url}/chat/completions`, { method: "POST", signal: AbortSignal.timeout(60_000), headers: { Authorization: `Bearer ${process.env[m.key]}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: m.model, temperature: 0.2, max_tokens: 1000, messages, tools: toolSchemas(v), tool_choice: "auto", ...m.extra }) }).catch((e) => ({ ok: false, status: 0, headers: new Headers(), text: async () => String(e) }) as unknown as Response);
    if (r.ok) { const d = await r.json(); return { q: d.choices[0].message, ms: performance.now() - t, tokens: d.usage?.total_tokens ?? 0 }; } const body = await r.text(); if (r.status !== 429) throw new Error(`${r.status} ${body.slice(0, 160)}`); const s = Number(r.headers.get("retry-after")) || 20; if (s > 120) throw new Error(`out of quota for ${Math.round(s / 60)} minutes`); await wait(s * 1000 + 600); } throw new Error("still over its limit");
}
const wanted = process.argv.slice(2), list = MODELS.filter((m) => process.env[m.key]?.trim() && (!wanted.length || wanted.includes(m.id))); if (!list.length) { console.log("No keys found. Run scripts/ai-keys.sh first."); process.exit(1); }
async function main() {
const table: Record<string, unknown>[] = [];
for (const m of list) {
  let good = 0, all = 0, ms: number[] = [], tokens = 0, broke = ""; console.log(`\n${m.label} (${m.by})`);
  for (const t of TASKS) { const v: View = { site: null, plot: null, mode: "city map", ...t.view }, r: Run = { calls: [], text: "" }, msg: unknown[] = [{ role: "system", content: "" }, { role: "user", content: t.say }];
    try { for (let i = 0; i < 8; i++) { msg[0] = { role: "system", content: `${SYSTEM}\nNOW: Wednesday, 9 December 2026 at 10:00 am, India.\nON SCREEN: ${JSON.stringify(v)}` }; const a = await turn(m, msg, v); ms.push(a.ms); tokens += a.tokens; msg.push({ role: "assistant", content: a.q.content ?? null, ...(a.q.tool_calls?.length ? { tool_calls: a.q.tool_calls } : {}) }); if (!a.q.tool_calls?.length) { r.text = (a.q.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim(); break; }
      for (const c of a.q.tool_calls) { const p = readArgs(c.function.name, c.function.arguments), ok = p.ok, args = p.ok ? p.args : {}; r.calls.push({ name: c.function.name, args, ok }); if (ok && c.function.name === "open_site") Object.assign(v, { site: "Vidhana Soudha", mode: "model" }); if (ok && c.function.name === "build") v.plot = PLOT; msg.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(ok ? (FAKE[c.function.name as ToolName]?.(args) ?? { done: true }) : { error: p.ok ? "" : p.error }) }); } } } catch (e) { broke = (e as Error).message; console.log(`  ${t.name}: ${broke}`); if (/quota|401|403|404/.test(broke)) break; }
    const c = t.check(r); good += c.filter((x) => x[1]).length; all += c.length; console.log(`  ${c.every((x) => x[1]) ? "ok  " : "MISS"} ${t.name}${c.filter((x) => !x[1]).map((x) => ` [${x[0]}]`).join("")}${c.every((x) => x[1]) ? "" : `\n         did: ${r.calls.map((x) => x.name + (x.ok ? "" : "!")).join(", ") || "nothing"}; said: ${r.text.slice(0, 160)}`}`); }
  ms = ms.sort((a, b) => a - b); table.push({ model: m.id, right: `${good} of ${all}`, "half of turns within": `${((ms[ms.length >> 1] ?? 0) / 1000).toFixed(1)} s`, slowest: `${((ms.at(-1) ?? 0) / 1000).toFixed(1)} s`, "tokens a task": Math.round(tokens / TASKS.length), trouble: broke.slice(0, 50) });
}
console.table(table);
}
void main();
