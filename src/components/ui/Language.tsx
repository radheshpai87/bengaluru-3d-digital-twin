"use client";
import { Check, Languages } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getLang, LANGS, onLang, setLang, type Lang } from "@/lib/i18n";

/** Runs once in every page: puts the page into the language chosen before, then shows it. */
export function LanguageStart() {
  useEffect(() => { const d = document.documentElement, l = d.dataset.lang as Lang | undefined, show = () => d.classList.remove("i18n-wait"); if (l && l !== "en" && l in LANGS) void setLang(l).finally(show); else show(); }, []);
  return null;
}
/** A small menu of languages. The names are written in their own script, and never translated. */
export function LanguagePick({ className = "", wide = false }: { className?: string; /** Show the language's name beside the icon. */ wide?: boolean }) {
  const l = useSyncExternalStore(onLang, getLang, () => "en" as Lang), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); addEventListener("pointerdown", f); addEventListener("keydown", k); return () => { removeEventListener("pointerdown", f); removeEventListener("keydown", k); }; }, [open]);
  return (
    <div ref={box} translate="no" className={`relative ${className}`}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label={`Language: ${LANGS[l]}`} title="Language" className={`flex h-10 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink ${open ? "bg-ink/5 text-ink" : ""}`}><Languages size={18} />{wide && <span className="hidden sm:inline">{LANGS[l]}</span>}</button>
      {open && <ul role="menu" aria-label="Language" className="sheet absolute right-0 top-full z-50 mt-1.5 w-40 p-1">{(Object.keys(LANGS) as Lang[]).map((k) => <li key={k}><button type="button" role="menuitemradio" aria-checked={l === k} lang={k} onClick={() => { setOpen(false); void setLang(k); }} className={`flex h-10 w-full items-center justify-between rounded-md px-3 text-left text-sm font-medium transition-colors hover:bg-ink/5 ${l === k ? "text-accent" : ""}`}>{LANGS[k]}{l === k && <Check size={15} />}</button></li>)}</ul>}
    </div>
  );
}
