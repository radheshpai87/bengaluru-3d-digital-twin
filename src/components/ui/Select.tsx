"use client";
import { Check, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

export interface Option { value: string; label: string; /** Shown quietly after the name. */ by?: string; note?: string }
/** A drop-down in the app's own style. Works like the browser's: arrows, Home, End, typing a name, Enter and Escape. */
export function Select({ label, value, options, onChange, className = "" }: { label: string; value: string; options: Option[]; onChange: (v: string) => void; className?: string }) {
  const id = useId(), box = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null), typed = useRef({ text: "", at: 0 }), [open, setOpen] = useState(false), [at, setAt] = useState(0), now = Math.max(0, options.findIndex((o) => o.value === value));
  const show = () => { setAt(now); setOpen(true); }, take = (i: number) => { setOpen(false); if (options[i] && options[i].value !== value) onChange(options[i].value); };
  useEffect(() => { if (!open) return; const f = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f); }, [open]);
  useEffect(() => { if (open) list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [open, at]);
  const key = (e: React.KeyboardEvent) => {
    const n = options.length, k = e.key; if (k === "Tab") return setOpen(false); if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!open) { if (k === "ArrowDown" || k === "ArrowUp" || k === "Enter" || k === " ") { e.preventDefault(); show(); } return; }
    if (k === "Escape") { e.stopPropagation(); setOpen(false); } else if (k === "ArrowDown") setAt((at + 1) % n); else if (k === "ArrowUp") setAt((at + n - 1) % n); else if (k === "Home") setAt(0); else if (k === "End") setAt(n - 1); else if (k === "Enter" || (k === " " && Date.now() - typed.current.at > 700)) take(at);
    else if (k.length === 1) { const t = typed.current; t.text = Date.now() - t.at > 700 ? k : t.text + k; t.at = Date.now(); const i = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text.toLowerCase())); if (i >= 0) setAt(i); } else return;
    e.preventDefault();
  };
  return (
    <div ref={box} className={`relative ${className}`}>
      <button type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}l`} aria-activedescendant={open ? `${id}${at}` : undefined} onClick={() => (open ? setOpen(false) : show())} onKeyDown={key} onBlur={() => setOpen(false)} className={`flex h-8 max-w-full items-center gap-1.5 rounded-md border px-2.5 font-medium transition-colors ${open ? "border-ink/40 text-ink" : "border-line text-muted hover:border-ink/40 hover:text-ink"}`}><span className="truncate">{options[now]?.label}</span><ChevronDown size={14} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} /></button>
      <AnimatePresence>{open && <motion.ul ref={list} id={`${id}l`} role="listbox" aria-label={label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={{ duration: 0.14 }} onPointerDown={(e) => e.preventDefault()} className="sheet thin-scroll absolute bottom-full left-0 z-20 mb-2 max-h-[min(24rem,44dvh)] w-[19.25rem] max-w-[calc(100vw-3rem)] overflow-y-auto p-1.5">
        {options.map((o, i) => <li key={o.value} id={`${id}${i}`} role="option" aria-selected={i === now} onPointerMove={() => setAt(i)} onClick={() => take(i)} className={`flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 ${i === at ? "bg-ink/[.07]" : ""}`}><span className="min-w-0 flex-1"><span className="flex items-baseline gap-1.5"><span className={`truncate text-[13px] font-semibold ${i === now ? "text-accent" : "text-ink"}`}>{o.label}</span>{o.by && <span className="shrink-0 text-[11px] text-muted">{o.by}</span>}</span>{o.note && <span className="mt-0.5 block text-xs leading-snug text-muted">{o.note}</span>}</span>{i === now && <Check size={15} className="shrink-0 text-accent" />}</li>)}
      </motion.ul>}</AnimatePresence>
    </div>
  );
}
