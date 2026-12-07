"use client";
import { ArrowLeft, Bot, FolderOpen, LogOut, Save, Search, Trash2, UserRound, X } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo, Mark } from "@/components/ui/bits";
import { ThemeToggle } from "@/components/ui/theme";
import type { ProjectState } from "@/lib/project";
import { api, useStudio } from "@/lib/store";
import { cityMap } from "./CityMap";

interface Hit { name: string; kind: string; lon: number; lat: number }
const KIND: Record<string, string> = { station: "Metro station", ward: "Ward", lake: "Lake", road: "Road", building: "Building", place: "Place", address: "Address", coordinates: "Coordinates" };

function SearchBox() {
  const [q, setQ] = useState(""), [hits, setHits] = useState<Hit[] | null>(null), [msg, setMsg] = useState(""), [at, setAt] = useState(0), input = useRef<HTMLInputElement>(null), seq = useRef(0);
  const find = useCallback(async (text: string, deep: boolean) => { const n = ++seq.current; if (text.trim().length < 2) { setHits(null); setMsg(""); return; } try { const r = await api<{ hits: Hit[] }>(`/api/search?q=${encodeURIComponent(text)}${deep ? "&deep=1" : ""}`); if (n !== seq.current) return; setHits(r.hits); setAt(0); setMsg(r.hits.length ? "" : deep ? "Nothing found in Bengaluru for that." : "Press Enter to search addresses too."); return r.hits; } catch (e) { if (n === seq.current) { setHits([]); setMsg((e as Error).message); } } }, []);
  useEffect(() => { const t = setTimeout(() => void find(q, false), 160); return () => clearTimeout(t); }, [q, find]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea")) { e.preventDefault(); input.current?.focus(); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  const go = (h: Hit) => { const s = useStudio.getState(); if (s.site) s.closeSite(); cityMap.current?.flyTo({ center: [h.lon, h.lat], zoom: h.kind === "ward" ? 14 : 16, pitch: 55, duration: 1800, essential: false }); setQ(""); setHits(null); input.current?.blur(); };
  return (
    <div className="relative min-w-0 flex-1 md:max-w-sm">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search Bengaluru" placeholder="Search a place, road, lake or ward" className="h-10 w-full rounded-md bg-ink/5 pl-9 pr-3 text-sm placeholder:text-muted focus:bg-panel focus:outline-none focus:ring-2 focus:ring-accent/40" role="combobox" aria-expanded={!!hits} aria-controls="hits"
        onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, Math.min((hits?.length ?? 1) - 1, a + (e.key === "ArrowDown" ? 1 : -1)))); } if (e.key === "Enter") { if (hits?.[at]) go(hits[at]); else void find(q, true); } if (e.key === "Escape") { setQ(""); setHits(null); } }} />
      {q && hits && <ul id="hits" role="listbox" className="sheet absolute inset-x-0 top-12 z-50 max-h-80 overflow-auto p-1.5">{hits.map((h, i) => <li key={`${h.name}${h.lon}${h.lat}`} role="option" aria-selected={i === at}><button type="button" onMouseEnter={() => setAt(i)} onClick={() => go(h)} className={`flex w-full items-baseline justify-between gap-3 rounded-md px-3 py-2 text-left text-sm ${i === at ? "bg-ink/5" : ""}`}><span className="truncate font-medium">{h.name}</span><span className="shrink-0 text-xs text-muted">{KIND[h.kind] ?? h.kind}</span></button></li>)}{msg && <li className="px-3 py-2 text-sm text-muted">{msg}</li>}</ul>}
    </div>
  );
}

function Projects({ close }: { close: () => void }) {
  const [list, setList] = useState<{ id: string; name: string; updated_at: string }[] | null>(null), [err, setErr] = useState(""), s = useStudio();
  useEffect(() => { api<{ projects: typeof list }>("/api/projects").then((r) => setList(r.projects)).catch((e) => setErr(e.message)); }, []);
  const open = async (id: string) => { try { const { project: p } = await api<{ project: { id: string; name: string; state: ProjectState } }>(`/api/projects/${id}`); close(); await s.restore(p.state); s.set({ project: { id: p.id, name: p.name } }); } catch (e) { setErr((e as Error).message); } };
  const remove = async (id: string, name: string) => { if (!confirm(`Delete “${name}”? This cannot be undone.`)) return; try { await api(`/api/projects/${id}`, { method: "DELETE" }); setList((l) => l?.filter((x) => x.id !== id) ?? null); if (s.project?.id === id) s.set({ project: null }); } catch (e) { setErr((e as Error).message); } };
  return (
    <div className="p-2"><p className="px-3 pb-2 pt-1 font-display font-bold">Your projects</p>{err && <p className="px-3 py-2 text-sm text-bad">{err}</p>}
      {list?.length === 0 && <p className="px-3 pb-3 text-sm text-muted">Open a site and press Save to keep it here.</p>}
      <ul className="max-h-72 overflow-auto">{list?.map((p) => <li key={p.id} className="group flex items-center"><button type="button" onClick={() => void open(p.id)} className="min-w-0 flex-1 rounded-md px-3 py-2 text-left hover:bg-ink/5"><span className="block truncate text-sm font-medium">{p.name}</span><span className="text-xs text-muted">{new Date(p.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span></button><button type="button" onClick={() => void remove(p.id, p.name)} aria-label={`Delete ${p.name}`} className="grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-bad/10 hover:text-bad"><Trash2 size={15} /></button></li>)}</ul>
    </div>
  );
}

export default function TopBar() {
  const s = useStudio(), [menu, setMenu] = useState<"projects" | "account" | "save" | null>(null), [name, setName] = useState(""), [note, setNote] = useState(""), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const f = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(null); }; addEventListener("pointerdown", f); return () => removeEventListener("pointerdown", f); }, []);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 3500); return () => clearTimeout(t); }, [note]);
  const save = async (n: string, id?: string) => { const state = s.snapshot(); if (!state) return; try { const { project } = await api<{ project: { id: string; name: string } }>(id ? `/api/projects/${id}` : "/api/projects", { method: id ? "PUT" : "POST", json: { name: n, state } }); s.set({ project }); setMenu(null); setNote("Saved"); } catch (e) { setNote((e as Error).message); } };
  const out = async () => { try { await api("/api/auth/logout", { json: {} }); s.set({ user: null, project: null }); setMenu(null); } catch (e) { setNote((e as Error).message); } };
  return (
    <header className="absolute inset-x-3 top-3 z-30" ref={box}>
      <div className="sheet flex h-14 items-center gap-1.5 px-2 md:gap-2 md:px-3">
        {s.site ? <button type="button" onClick={s.closeSite} className="btn-quiet shrink-0 !px-2.5 text-ink"><ArrowLeft size={17} /><span className="hidden sm:inline">City map</span></button> : <Link href="/" aria-label="Naksha home" className="shrink-0 px-1.5"><span className="hidden md:block"><Logo /></span><span className="md:hidden"><Mark /></span></Link>}
        <span className="hidden h-6 w-px bg-line md:block" />
        {s.site ? <p className="min-w-0 flex-1 truncate font-display font-bold">{s.project?.name ?? s.site.name}</p> : <SearchBox />}
        <div className="ml-auto flex shrink-0 items-center">
          {note && <span role="status" className="mr-2 hidden max-w-[16rem] truncate text-sm text-muted md:block">{note}</span>}
          <button type="button" onClick={() => s.set({ copilot: !s.copilot })} aria-pressed={s.copilot} className={`btn-quiet !px-2.5 ${s.copilot ? "bg-ink/5 !text-ink" : ""}`}><Bot size={18} /><span className="hidden lg:inline">Copilot</span></button>
          {s.site && <button type="button" onClick={() => { if (!s.user) return setMenu("account"); if (s.project) void save(s.project.name, s.project.id); else { setName(s.site!.name); setMenu("save"); } }} className="btn-quiet !px-2.5"><Save size={18} /><span className="hidden lg:inline">Save</span></button>}
          {s.user && <button type="button" onClick={() => setMenu(menu === "projects" ? null : "projects")} aria-label="Open your projects" className="btn-quiet !px-2.5"><FolderOpen size={18} /></button>}
          <ThemeToggle />
          {s.user ? <button type="button" onClick={() => setMenu(menu === "account" ? null : "account")} aria-label="Your account" className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-leaf font-display text-sm font-bold text-panel">{s.user.name[0]?.toUpperCase()}</button> : s.user === null && <Link href="/login?next=/studio" className="btn-line ml-1 !px-3"><UserRound size={16} /><span className="hidden sm:inline">Sign in</span></Link>}
        </div>
      </div>
      <AnimatePresence>{menu && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.14 }} className="sheet absolute right-0 top-16 w-80 max-w-full">
        {menu === "projects" && <Projects close={() => setMenu(null)} />}
        {menu === "save" && <form className="p-4" onSubmit={(e) => { e.preventDefault(); void save(name); }}><label className="text-sm font-semibold" htmlFor="pn">Project name</label><div className="mt-2 flex gap-2"><input id="pn" autoFocus required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="field" /><button className="btn-primary h-11">Save</button></div></form>}
        {menu === "account" && (s.user ? <div className="p-4"><p className="font-semibold">{s.user.name}</p><p className="truncate text-sm text-muted">{s.user.email}</p><button type="button" onClick={() => void out()} className="btn-line mt-4 w-full"><LogOut size={16} />Sign out</button></div> : <div className="relative p-4"><button type="button" aria-label="Close" onClick={() => setMenu(null)} className="absolute right-3 top-3 text-muted"><X size={16} /></button><p className="font-display font-bold">Sign in to save</p><p className="mt-1 text-sm text-muted">Projects are kept in your account. Exports work without one.</p><Link href="/login?next=/studio" className="btn-primary mt-4 w-full">Sign in</Link></div>)}
      </motion.div>}</AnimatePresence>
    </header>
  );
}
