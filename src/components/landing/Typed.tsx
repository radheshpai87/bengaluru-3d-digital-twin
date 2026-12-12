"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useCalm, useSeen } from "@/components/landing/seen";
import { getLang, onLang, say, type Lang } from "@/lib/i18n";

const TYPE = 70, ERASE = 32, HOLD = 2200, GAP = 320; // milliseconds
/** Types each phrase in turn, for as long as the page is open. It waits while the pointer is on it or it is out of sight, and never leaves its line empty (an empty line would be taken out of the page, which a translated page cannot survive), and stays still for people who ask for less motion. */
export function Typed({ words: english, className = "" }: { words: readonly string[]; className?: string }) {
  // In another language the whole phrase is translated first and typed letter by letter, one written letter at a time (a Kannada letter can be several characters).
  const lang = useSyncExternalStore(onLang, getLang, () => "en" as Lang), words = useMemo(() => english.map((w) => { const t = lang === "en" ? w : say(w) ?? w; return [...new Intl.Segmenter(lang, { granularity: "grapheme" }).segment(t)].map((g) => g.segment); }), [english, lang]);
  const el = useRef<HTMLSpanElement>(null), here = useSeen(el), calm = useCalm(), [s, set] = useState({ i: 0, n: words[0].length, back: false }), [wait, setWait] = useState(false), word = words[s.i], full = !s.back && s.n === word.length;
  useEffect(() => {
    if (calm || wait || !here) return;
    const t = setTimeout(() => set(full ? { ...s, back: true } : s.back && s.n === 0 ? { i: (s.i + 1) % words.length, n: 0, back: false } : { ...s, n: s.n + (s.back ? -1 : 1) }), full ? HOLD : s.back ? (s.n ? ERASE : GAP) : TYPE);
    return () => clearTimeout(t);
  }, [s, full, calm, wait, here, words]);
  useEffect(() => set({ i: 0, n: words[0].length, back: false }), [words]);
  return <span ref={el} translate="no" onPointerEnter={() => setWait(true)} onPointerLeave={() => setWait(false)} className={`block whitespace-nowrap ${className}`}>{calm ? words[0].join("") : word.slice(0, s.n).join("") || "\u200b"}<span className={`ml-[0.06em] inline-block h-[0.82em] w-[0.07em] translate-y-[0.1em] bg-current motion-reduce:hidden ${full ? "animate-caret" : ""}`} /></span>;
}
