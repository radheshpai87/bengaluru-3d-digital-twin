// Builds the dictionaries the app loads, public/i18n/kn.json and ml.json, from the tables in i18n/.
//   i18n/strings.tsv   English, Kannada, Malayalam: one piece of text per line
//   i18n/patterns.tsv  the same for text with numbers or names in it. {n#} is a number kept as it is, {x} any text kept as it is, {x:t} any text translated too
// Lines starting with # are notes. It stops on a missing translation, a line given twice, or a pattern whose {parts} do not match.
import { readFileSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(`../i18n/${f}`, import.meta.url), "utf8").split("\n").map((l, i) => [l, i + 1]).filter(([l]) => l.trim() && !l.startsWith("#") && !l.startsWith("en\t"));
const out = { kn: { t: {}, p: [] }, ml: { t: {}, p: [] } }, bad = [], seen = new Map();
const norm = (s) => s.replace(/\s+/g, " ").trim();
for (const [l, n] of read("strings.tsv")) { const [en, kn, ml, ...rest] = l.split("\t").map(norm); if (!en || !kn || !ml || rest.length) { bad.push(`strings.tsv:${n} needs exactly three columns`); continue; } if (seen.has(en)) { if (seen.get(en)[0] !== kn || seen.get(en)[1] !== ml) bad.push(`strings.tsv:${n} "${en}" is given twice, differently`); continue; } seen.set(en, [kn, ml]); out.kn.t[en] = kn; out.ml.t[en] = ml; }
const parts = (s) => [...s.matchAll(/\{([a-z0-9]+)(?:#|:t)?\}/gi)].map((m) => m[1]).sort().join(",");
for (const [l, n] of read("patterns.tsv")) { const [en, kn, ml, ...rest] = l.split("\t").map(norm); if (!en || !kn || !ml || rest.length) { bad.push(`patterns.tsv:${n} needs exactly three columns`); continue; } for (const [x, w] of [[kn, "kn"], [ml, "ml"]]) if (parts(x) !== parts(en)) bad.push(`patterns.tsv:${n} ${w} has {${parts(x)}}, English has {${parts(en)}}`); out.kn.p.push([en, kn]); out.ml.p.push([en, ml]); }
const script = { kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/ }; // every translation is written at least partly in its own script, unless it is kept exactly as it is, like a name
for (const [w, d] of Object.entries(out)) { for (const [en, t] of Object.entries(d.t)) if (t !== en && !script[w].test(t)) bad.push(`${w}: "${en}" reads "${t}", with no ${w === "kn" ? "Kannada" : "Malayalam"} in it`); for (const [en, t] of d.p) if (t !== en.replace(/\{([a-z0-9]+)(?:#|:t)\}/gi, "{$1}") && !/^[{}a-z0-9#:+× ,.%°/-]+$/i.test(t) && !script[w].test(t)) bad.push(`${w}: pattern "${en}" has no ${w === "kn" ? "Kannada" : "Malayalam"} in it`); }
// the most specific first: a pattern with more fixed words wins over a looser one, and "{a:t}. {b:t}", which only splits sentences, comes last
const fixed = (p) => p.replace(/\{[a-z0-9]+(?:#|:t)?\}/gi, "").length; for (const d of Object.values(out)) d.p = d.p.map((x, i) => [x, i]).sort((a, b) => fixed(b[0][0]) - fixed(a[0][0]) || a[1] - b[1]).map(([x]) => x);
if (bad.length) { console.error(bad.slice(0, 40).join("\n") + (bad.length > 40 ? `\n…and ${bad.length - 40} more` : "")); process.exit(1); }
for (const [w, d] of Object.entries(out)) writeFileSync(new URL(`../public/i18n/${w}.json`, import.meta.url), JSON.stringify(d));
console.log(`${seen.size} texts and ${out.kn.p.length} patterns, in Kannada and Malayalam`);
