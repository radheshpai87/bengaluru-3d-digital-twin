"use client";
import { ArrowUp, Bookmark, Check, ChevronDown, Plus, Square, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Mark } from "@/components/ui/bits";
import { Select } from "@/components/ui/Select";
import { useChat } from "@/lib/chat";
import { api } from "@/lib/store";
import { useParts } from "@/lib/use-parts";

const START = ["Open Vidhana Soudha and show its shadows at 5 pm", "Which wards collect the most water?", "What are the setbacks for a 30 by 40 ft plot?"], SITE = ["How hot and how green is it here?", "Find room for flats and add a basement", "Show me the evening rush"], PLOT = ["How many homes fit, and is there enough parking?", "Show me the basement", "Make it two floors taller"];
const same = (a: string[], b: string[]) => a.map((x, i) => b[i] ?? x);

/** Chats kept in the open project. */
function Chats({ close }: { close: () => void }) {
  const s = useParts(), c = useChat(), [list, set] = useState<{ id: string; title: string; updated_at: string }[] | null>(null), [err, setErr] = useState(""), p = s.project;
  useEffect(() => { if (p) api<{ chats: NonNullable<typeof list> }>(`/api/chats?project=${p.id}`).then((r) => set(r.chats)).catch((e) => setErr((e as Error).message)); }, [p]);
  const drop = async (id: string) => { try { await api(`/api/chats/${id}`, { method: "DELETE" }); set((l) => l?.filter((x) => x.id !== id) ?? null); if (c.saved?.id === id) c.forget(); } catch (e) { setErr((e as Error).message); } };
  return (<div className="border-b border-line p-2"><button type="button" onClick={() => { c.fresh(); close(); }} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold hover:bg-ink/5"><Plus size={15} />New chat</button>
    {p ? <><p className="px-3 pb-1 pt-2 text-xs text-muted">Chats in {p.name}</p>{err && <p className="px-3 py-1 text-sm text-bad">{err}</p>}{list?.length === 0 && <p className="px-3 pb-2 text-sm text-muted">None saved yet.</p>}<ul className="thin-scroll max-h-52 overflow-auto">{list?.map((x) => <li key={x.id} className="flex items-center"><button type="button" onClick={() => { void c.load(x.id); close(); }} className={`min-w-0 flex-1 truncate rounded-md px-3 py-2 text-left text-sm hover:bg-ink/5 ${c.saved?.id === x.id ? "font-semibold" : ""}`}>{x.title}</button><button type="button" aria-label={`Delete the chat ${x.title}`} onClick={() => void drop(x.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted hover:bg-bad/10 hover:text-bad"><Trash2 size={14} /></button></li>)}</ul></> : <p className="px-3 pb-2 pt-1 text-xs leading-relaxed text-muted">Open or save a project to keep several chats with it.</p>}</div>);
}

export default function Copilot() {
  const s = useParts(), c = useChat(), [text, setText] = useState(""), [menu, setMenu] = useState(false), [naming, setNaming] = useState<string | null>(null), end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null), ideas = s.design ? same(SITE, PLOT) : s.site ? same(START, SITE) : START, name = c.models.find((m) => m.id === c.by)?.label;
  const { greet } = c; useEffect(() => { greet(); if (innerWidth >= 768) box.current?.focus(); }, [greet]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [c.lines, c.doing, c.steps, c.note]);
  const go = (q: string) => { setText(""); setMenu(false); void c.send(q); }, keep = () => { if (s.project) void c.save(); else setNaming(s.site?.name ?? ""); };
  return (
    <motion.aside initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.18 }} aria-label="Copilot" className="sheet absolute inset-x-3 bottom-20 z-40 flex h-[58dvh] flex-col md:inset-x-auto md:bottom-3 md:right-3 md:top-[5.25rem] md:h-auto md:w-[21rem]">
      <div className="flex items-center gap-1 border-b border-line py-2 pl-4 pr-2"><button type="button" aria-expanded={menu} onClick={() => setMenu(!menu)} className="flex min-w-0 items-center gap-1.5 rounded-md py-1 font-display font-bold"><span className="truncate">{c.saved?.title ?? "Copilot"}</span><ChevronDown size={15} className={`shrink-0 text-muted transition-transform ${menu ? "rotate-180" : ""}`} /></button>
        <span className="flex-1" />{c.lines.length > 0 && (c.saved ? <span className="flex items-center gap-1 px-2 text-xs text-muted"><Check size={13} />Saved</span> : <button type="button" onClick={keep} className="btn-quiet h-8 !px-2 text-[13px]"><Bookmark size={14} />Save chat</button>)}<button type="button" aria-label="Close copilot" onClick={() => s.set({ copilot: false })} className="grid h-9 w-9 place-items-center rounded-md text-muted hover:text-ink"><X size={18} /></button></div>
      {menu && <Chats close={() => setMenu(false)} />}
      {naming !== null && <form className="border-b border-line p-3" onSubmit={(e) => { e.preventDefault(); void c.save(naming); setNaming(null); }}><label htmlFor="cn" className="text-sm font-semibold">Save this chat as a project</label><p className="mt-0.5 text-xs text-muted">The open site and building are saved with it.</p><div className="mt-2 flex gap-2"><input id="cn" autoFocus required maxLength={120} value={naming} onChange={(e) => setNaming(e.target.value)} placeholder="Project name" className="field h-10" /><button className="btn-primary">Save</button><button type="button" onClick={() => setNaming(null)} aria-label="Do not save" className="btn-quiet !px-2"><X size={16} /></button></div></form>}
      <div className="thin-scroll flex-1 space-y-3.5 overflow-y-auto p-4 text-sm leading-relaxed" aria-live="polite">
        {c.hello && <div className="flex gap-2.5"><span className="mt-0.5 shrink-0"><Mark size={20} /></span><p className="text-[15px]">{c.hello}</p></div>}
        {!c.lines.length && <ul className="space-y-1.5 pt-1">{ideas.map((i) => <li key={i}><button type="button" onClick={() => go(i)} className="w-full rounded-md border border-line px-3 py-2 text-left hover:border-ink/40">{i}</button></li>)}</ul>}
        {c.lines.map((l, i) => l.who === "me" ? <p key={i} translate="no" className="ml-8 w-fit max-w-full justify-self-end break-words rounded-md bg-ink px-3 py-2 text-bg">{l.text}</p> : <div key={i}>{l.did && <p className="mb-1 text-xs text-muted">{l.did.map((d, j) => <span key={j}>{j ? " · " : ""}{d}</span>)}</p>}<p className="whitespace-pre-wrap break-words">{l.text}</p></div>)}
        {c.doing && <div role="status">{c.steps.length > 0 && <p className="mb-1 text-xs text-muted">{c.steps.join(" · ")}</p>}<p className="animate-pulse text-muted">{c.doing}…</p></div>}{c.error && <p role="alert" className="text-bad">{c.error}</p>}{c.note && <p className="text-xs text-muted">{c.note}</p>}<div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); go(text); }} className="border-t border-line p-3"><div className="flex items-end gap-2"><textarea ref={box} rows={1} value={text} onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`; }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!c.doing) go(text); } }} maxLength={2000} aria-label="Message" placeholder="Ask, or tell me what to build" className="field h-11 min-h-11 resize-none py-2.5" />{c.doing ? <button type="button" onClick={c.stop} aria-label="Stop" className="btn-line h-11 w-11 shrink-0 !px-0"><Square size={15} fill="currentColor" /></button> : <button aria-label="Send" disabled={!text.trim()} className="btn-primary h-11 w-11 shrink-0 !px-0"><ArrowUp size={18} /></button>}</div>
        {c.models.length > 0 && <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted"><Select label="AI model" className="min-w-0" value={c.models.some((m) => m.id === c.model) ? c.model : ""} onChange={c.choose} options={[{ value: "", label: "Best model available", note: "Moves to the next one when a model is busy" }, ...c.models.map((m) => ({ value: m.id, label: m.label, by: m.by, note: m.note }))]} />{name && <span className="truncate">Answered by {name}</span>}</div>}</form>
    </motion.aside>
  );
}
