"use client";
/**
 * The app in Kannada or Malayalam. The pages are written in English; this swaps their text for the chosen language as it appears and changes.
 *
 * Text is only ever changed in place, never moved or replaced, so React keeps working on the same pieces of the page. When React writes new English,
 * the browser reports it and it is translated again before it is drawn. Choosing English puts every original back.
 * Only what is in the dictionary changes. Place and street names, the map, and anything inside [translate="no"] stay as they are.
 */
import { LANG_KEY, type Lang } from "./langs";
import { compile, look, type Book, type Compiled } from "./lingo";

export { LANG_KEY, LANGS, type Lang } from "./langs";
export type { Book } from "./lingo";

const ATTRS = ["placeholder", "aria-label", "title", "alt", "aria-valuetext"], SKIP = "script,style,noscript,textarea,code,pre,[translate=no],.maplibregl-control-container,.maplibregl-marker,.maplibregl-popup";
let lang: Lang = "en", book: Compiled | null = null, watch: MutationObserver | null = null, busy = false;
const orig = new WeakMap<Text, string>(), wrote = new WeakMap<Text, string>(), origAttr = new WeakMap<Element, Map<string, string>>(), wroteAttr = new WeakMap<Element, Map<string, string>>(), touched = new Set<WeakRef<Element>>(), seen = new Set<string>();
/** The translation of one piece of text in the language in use, or null if there is none. */
export function say(text: string): string | null {
  if (!book) return null; const out = look(book, text);
  if (out === null && /[A-Za-z]/.test(text) && (process.env.NODE_ENV !== "production" || (globalThis as { __i18nLog?: boolean }).__i18nLog)) seen.add(text.replace(/\s+/g, " ").trim());
  return out;
}
/** For the scripts that check the translations: every text is looked up, and gaps are listed, but the page stays in English so they can find their way around. */
const dry = () => !!(globalThis as { __i18nDry?: boolean }).__i18nDry;
const skipped = (e: Element | null) => !e || !!e.closest(SKIP);
const original = (n: Text) => { const w = wrote.get(n); if (w === undefined || w !== n.nodeValue) { orig.set(n, n.nodeValue ?? ""); wrote.delete(n); } return orig.get(n) ?? n.nodeValue ?? ""; };
const put = (n: Text, v: string) => { if (dry()) return; if (n.nodeValue !== v) n.nodeValue = v; wrote.set(n, v); };
/** One element whose children are all text: its pieces are read as one sentence, so "{n} things need changing" is found even when React wrote it in three parts. */
function element(e: Element) {
  if (skipped(e)) return; const kids = [...e.childNodes].filter((k) => k.nodeType !== 8); // pages made on the server put empty comments between pieces of text
  if (kids.length > 1 && kids.every((k) => k.nodeType === 3)) { const t = kids as Text[], whole = t.map(original).join(""), out = lang === "en" ? null : say(whole); if (out !== null) { t.forEach((n, i) => put(n, i ? "" : out)); touched.add(new WeakRef(e)); return; } }
  for (const k of kids) if (k.nodeType === 3) { const n = k as Text, o = original(n), out = lang === "en" ? null : say(o); put(n, out ?? o); if (out !== null) touched.add(new WeakRef(e)); }
  for (const a of ATTRS) attr(e, a);
}
function attr(e: Element, a: string) {
  const v = e.getAttribute(a); if (v === null) return; let o = origAttr.get(e), w = wroteAttr.get(e); if (!o) origAttr.set(e, (o = new Map())); if (!w) wroteAttr.set(e, (w = new Map()));
  if (w.get(a) !== v) { o.set(a, v); w.delete(a); } const from = o.get(a) ?? v, out = lang === "en" ? from : say(from) ?? from; if (dry()) return; if (out !== v) e.setAttribute(a, out); w.set(a, out); if (out !== from) touched.add(new WeakRef(e));
}
function walk(root: Node) {
  if (root.nodeType === 3) { const p = root.parentElement; if (p) element(p); return; } if (root.nodeType !== 1) return; const r = root as Element; if (skipped(r)) return;
  element(r); const it = document.createTreeWalker(r, NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => ((n as Element).matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }); while (it.nextNode()) element(it.currentNode as Element);
}
let title = "", titleSet = ""; const head = () => { if (document.title !== titleSet) title = document.title; const out = lang === "en" ? title : say(title) ?? title; titleSet = out; if (document.title !== out) document.title = out; };
function start() {
  watch?.disconnect(); watch = new MutationObserver((list) => { if (busy) return; busy = true; try { const done = new Set<Node>(); for (const m of list) { if (m.type === "childList") m.addedNodes.forEach((n) => { if (!done.has(n)) { done.add(n); walk(n); } }); else if (m.type === "characterData") { const p = m.target.parentElement; if (p && !done.has(p)) { done.add(p); element(p); } } else if (m.type === "attributes" && m.target.nodeType === 1 && !skipped(m.target as Element)) attr(m.target as Element, m.attributeName!); } head(); } finally { busy = false; watch?.takeRecords(); } });
  watch.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); new MutationObserver(head).observe(document.querySelector("title") ?? document.head, { childList: true, characterData: true, subtree: true });
}
const loaded: Partial<Record<Lang, Promise<Book>>> = {};
const load = (l: Lang) => (loaded[l] ??= fetch(`/i18n/${l}.json?v=${process.env.I18N ?? "0"}`).then((r) => { if (!r.ok) throw new Error(`No ${l} dictionary`); return r.json() as Promise<Book>; }));
/** Switch the whole page to a language. English puts the originals back. */
export async function setLang(l: Lang) {
  lang = l; document.documentElement.lang = l === "en" ? "en" : l; document.documentElement.dataset.lang = l;
  try { document.cookie = `${LANG_KEY}=${l}; path=/; max-age=31536000; samesite=lax`; localStorage.setItem(LANG_KEY, l); } catch { /* kept for this page only */ }
  if (l !== "en") { const b = await load(l).catch(() => null); if (lang !== l) return; if (!b) { lang = "en"; return; } book = compile(b); } else book = null;
  busy = true; try { if (l === "en") for (const r of touched) { const e = r.deref(); if (e) element(e); } touched.clear(); walk(document.body); head(); } finally { busy = false; watch?.takeRecords(); }
  if (!watch) start(); subs.forEach((f) => f()); if ((globalThis as { __i18nLog?: boolean }).__i18nLog) Object.assign(globalThis, { __i18nMissing: missing }); // read by the scripts that check the translations
}
export const getLang = () => lang;
const subs = new Set<() => void>();
export const onLang = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
/** Texts that found no translation, for checking that nothing was missed. */
export const missing = () => [...seen];
