/** How a piece of English is found in a dictionary. No page needed, so it can be tested on its own. Used by i18n.ts. */
export interface Book { t: Record<string, string>; p: [string, string][] }
interface Rule { re: RegExp; names: string[]; to: string }
export interface Compiled { t: Map<string, string>; p: Rule[]; memo: Map<string, string> }
const esc = (s: string) => s.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
/** "Height is {h#} m." becomes a pattern that keeps the number. {x#} is only ever a number (or a time), {x} is anything, and {x:t} is anything that is translated too. */
const rule = ([from, to]: [string, string]): Rule => { const names: string[] = []; const re = new RegExp(`^${from.split(/(\{[a-z0-9]+(?:#|:t)?\})/i).map((p) => { const m = p.match(/^\{([a-z0-9]+)(#|:t)?\}$/i); if (!m) return esc(p); names.push(m[1] + (m[2] === ":t" ? ":t" : "")); return m[2] === "#" ? "([−+±-]?\\d[\\d,.:]*)" : "(.+?)"; }).join("")}$`); return { re, names, to: to.replace(/\{([a-z0-9]+)#\}/gi, "{$1}") }; };
export const compile = (b: Book): Compiled => ({ t: new Map(Object.entries(b.t)), p: b.p.map(rule), memo: new Map() });
/** The translation of one piece of text, or null if there is none. Spaces at the ends are kept. */
export function look(c: Compiled, text: string): string | null {
  const key = text.replace(/\s+/g, " ").trim(); if (!key || !/[A-Za-z]/.test(key)) return null;
  let out = c.t.get(key) ?? c.memo.get(key) ?? null;
  if (out === null) for (const r of c.p) { const m = key.match(r.re); if (!m) continue; const v: Record<string, string> = {}; r.names.forEach((n, i) => { const k = n.replace(/:t$/, ""); v[k] = n.endsWith(":t") ? (look(c, m[i + 1]) ?? m[i + 1]) : m[i + 1]; }); out = r.to.replace(/\{([a-z0-9]+)\}/gi, (_, k) => v[k] ?? ""); if (c.memo.size > 3000) c.memo.clear(); c.memo.set(key, out); break; } // a clock or a counter asks for the same few texts again and again
  if (out === null) return null;
  return text.match(/^\s*/)![0] + out + text.match(/\s*$/)![0];
}
