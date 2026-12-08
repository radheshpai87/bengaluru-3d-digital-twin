/**
 * What Naksha counts. Only the names below can ever be stored, and only as a total for the day:
 * nothing typed, searched, drawn or opened, and nothing that says who did it. Shared by the browser and the server.
 */
export const PAGES = ["/", "/studio", "/login", "/metro", "/metro/station", "/setback-calculator", "/about", "/privacy", "/terms", "other"] as const;
export const SOURCES = { Google: /(^|\.)google\./, Bing: /(^|\.)bing\.com$/, DuckDuckGo: /(^|\.)duckduckgo\.com$/, GitHub: /(^|\.)github\.com$/, LinkedIn: /(^|\.)(linkedin\.com|lnkd\.in)$/, WhatsApp: /(^|\.)whatsapp\.com$/, "X": /^(t\.co|(.*\.)?(x|twitter)\.com)$/, Reddit: /(^|\.)reddit\.com$/, Facebook: /(^|\.)facebook\.com$/, Instagram: /(^|\.)instagram\.com$/, YouTube: /(^|\.)youtube\.com$/, "AI assistants": /(^|\.)(chatgpt\.com|openai\.com|claude\.ai|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/ } as const;
export const FEATURES = { site: "Opened a site", explode: "Exploded view", plate: "Studied one plate", walk: "Walked a street", traffic: "Ran the traffic", plot: "Placed a plot", sun: "Sun panel", water: "Water panel", copilot: "Opened the copilot", save: "Saved a project" } as const;
export const EXPORTS = ["png", "svg", "dxf", "glb", "obj", "stl", "geojson"] as const;
export type Feature = keyof typeof FEATURES;

/** Upper edges in milliseconds. A time is stored as the number of its box, which is enough for "three in four were faster than". */
export const EDGES = [25, 50, 100, 200, 300, 500, 800, 1200, 1800, 2500, 4000, 6000, 10000, 20000];
export const box = (ms: number) => { const i = EDGES.findIndex((e) => ms <= e); return i < 0 ? EDGES.length : i; };
/** The time that a share `p` of visits beat. Slides inside the box it falls in. */
export function percentile(counts: Record<string, number>, p: number): number | null {
  const n = Array.from({ length: EDGES.length + 1 }, (_, i) => counts[i] ?? 0), all = n.reduce((a, b) => a + b, 0); if (!all) return null; let left = p * all;
  for (let i = 0; i < n.length; i++) { if (left <= n[i] && n[i]) { const lo = i ? EDGES[i - 1] : 0, hi = EDGES[i] ?? EDGES[EDGES.length - 1]; return lo + (hi - lo) * (left / n[i]); } left -= n[i]; } return EDGES[EDGES.length - 1];
}
const has = (o: object, k: string) => Object.hasOwn(o, k);
/** Everything a browser may report. Anything else is dropped, so nobody can fill the table with text of their own. */
export const ALLOWED: Record<string, (d: string) => boolean> = {
  view: (d) => (PAGES as readonly string[]).includes(d), from: (d) => has(SOURCES, d) || d === "Another site" || d === "Typed or saved link", device: (d) => ["Phone", "Tablet", "Computer"].includes(d), use: (d) => has(FEATURES, d), export: (d) => (EXPORTS as readonly string[]).includes(d),
  "t:page": (d) => /^\d{1,2}$/.test(d) && +d <= EDGES.length, "t:site": (d) => /^\d{1,2}$/.test(d) && +d <= EDGES.length, fps: (d) => ["smooth", "fair", "slow"].includes(d),
};
export const pageOf = (p: string) => (/^\/metro\/[^/]+$/.test(p) ? "/metro/station" : (PAGES as readonly string[]).includes(p) ? p : "other");
export function sourceOf(referrer: string, host: string): string | null { if (!referrer) return "Typed or saved link"; if (!URL.canParse(referrer)) return null; const h = new URL(referrer).hostname; if (h === host.split(":")[0]) return null; return Object.entries(SOURCES).reverse().find(([, r]) => r.test(h))?.[0] ?? "Another site"; }

/** Take out anything that could point at a person or a place before an error is kept. */
export const scrub = (t: unknown, max = 300) => String(t ?? "").replace(/(https?:\/\/[^\s)?#]+)[?#][^\s):]*/g, "$1").replace(/([?&][\w-]+)=[^\s&)]+/g, "$1=…").replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]").replace(/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, "[id]").replace(/\b(?=[\w-]*\d)[\w-]{28,}\b/g, "[token]").replace(/-?\d+\.\d{3,}/g, "[number]").slice(0, max);
export const NOISE = /ResizeObserver loop|^Script error\.?$|extension:\/\/|The play\(\) request|AbortError/;
