"use client";
import { create } from "zustand";
import { DOING, run, view } from "./agent";
import type { Line } from "./chats";
import type { Message, ToolName } from "./copilot";
import { gate } from "./gate";
import { getLang } from "./i18n";
import { api, useStudio } from "./store";
import { fault } from "./track";
import { welcome } from "./welcome";

/** The conversation. Kept outside the panel, so closing the panel or opening another site does not lose it. */
interface Chat {
  hello: string; lines: Line[]; /** What the model is shown: the last few turns in full. */ memory: Message[]; doing: string; steps: string[]; error: string; by: string | null; model: string; models: { id: string; label: string; by: string; note: string }[];
  /** Set once the person has chosen to save. From then on it is kept up to date. */ saved: { id: string; project: string; title: string } | null; note: string;
  greet: () => void; send: (q: string) => Promise<void>; stop: () => void; fresh: () => void; save: (name?: string) => Promise<void>; load: (id: string) => Promise<void>; forget: () => void; choose: (m: string) => void;
}
let ctl: AbortController | null = null, turn = 0;
const LAST = "naksha-hello", MODEL = "naksha-model", mem = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const tidy = (t: string) => t.replace(/\*\*|__|^#+\s*/gm, "").replace(/^\s*[-*•]\s+/gm, "").replace(/[   ]/g, " ").replace(/‑/g, "-").trim();
/** Keep the last turns. Data read in earlier turns is dropped: it would be sent again every time, and the answer already has what mattered. */
function shorten(m: Message[]): Message[] { const users = m.flatMap((x, i) => (x.role === "user" ? [i] : [])), start = users[users.length - 1] ?? 0, old = m.slice(users[Math.max(0, users.length - 5)] ?? 0, start).filter((x) => x.role === "user" || (x.role === "assistant" && !x.tool_calls?.length && x.content)); const now = m.slice(start); let room = 11000; for (let i = now.length - 1; i >= 0; i--) { const x = now[i]; if (x.role !== "tool") continue; if (room < 400) now[i] = { ...x, content: `${x.content.slice(0, 300)}…` }; room -= x.content.length; } return [...old, ...now]; }

/** Free models allow so many words a minute. When all of them are resting for a moment, wait and go on from the same step: the person should not have to ask twice. */
async function patient<T>(ask: () => Promise<T>, live: () => boolean, say: (t: string) => void): Promise<T | null> {
  for (let left = 120; ; ) { try { return await ask(); } catch (e) { const s = Number((e as Error).message.match(/Try again in (\d+) seconds/)?.[1] ?? 0) + 1; if (s < 2 || s > left) throw e; left -= s; for (let k = s; k > 0; k--) { if (!live()) return null; say(`The free AI models need ${k === 1 ? "a second" : `${k} seconds`}`); await new Promise((r) => setTimeout(r, 1000)); } say("Thinking"); } }
}

export const useChat = create<Chat>((set, get) => ({
  hello: "", lines: [], memory: [], doing: "", steps: [], error: "", by: null, model: "", models: [], saved: null, note: "",
  greet: () => {
    if (!get().models.length) { set({ model: mem.get(MODEL) ?? "" }); api<{ models: Chat["models"] }>("/api/ai").then((r) => set({ models: r.models })).catch(() => {}); }
    if (get().hello && get().lines.length) return; const s = useStudio.getState(), say = (counts?: Record<string, number>) => { const t = welcome({ name: s.user?.name ?? "", now: new Date(), site: s.site?.name, project: s.project?.name, counts }, mem.get(LAST)); mem.set(LAST, t); set({ hello: t }); };
    if (facts) say(facts); else { say(); api<{ counts: Record<string, number> }>("/api/facts").then((r) => { facts = r.counts; }).catch(() => {}); }
  },
  send: async (q) => {
    q = q.trim().slice(0, 2000); if (!q || get().doing) return; const id = ++turn, live = () => id === turn, lines = [...get().lines, { who: "me", text: q } as Line]; set({ lines, error: "", note: "", steps: [] });
    const finish = (text: string, did: string[]) => { set((c) => ({ lines: [...c.lines, { who: "copilot", text, ...(did.length ? { did: did.slice(0, 12) } : {}) }], doing: "", steps: [] })); const c = get(); if (c.saved) void c.save(); };
    const quick = gate(q); if (quick) { finish(quick.text, []); return; } // no AI needed, nothing sent
    ctl = new AbortController(); const signal = ctl.signal; let m: Message[] = [...get().memory, { role: "user", content: q }]; const did: string[] = []; set({ doing: "Thinking" });
    try {
      for (let i = 0; i < 11; i++) {
        const r = await patient(() => api<{ message: Extract<Message, { role: "assistant" }>; by: string | null }>("/api/ai", { json: { messages: shorten(m).slice(-38), view: view(), model: get().model || null, last: i >= 9, lang: getLang() }, signal }), live, (t) => set({ doing: t })); if (!r || !live()) return; m = [...m, r.message]; set({ memory: m, by: r.by });
        if (!r.message.tool_calls?.length) { finish(tidy(r.message.content ?? "") || "Done.", did); return; }
        for (const c of r.message.tool_calls) { const d = DOING[c.function.name as ToolName] ?? ["Working", "Worked on it"]; set({ doing: d[0] }); const out = await run(c.function.name, c.function.arguments); if (!live()) return; if (did[did.length - 1] !== d[1]) did.push(d[1]); m = [...m, { role: "tool", tool_call_id: c.id, content: out }]; set({ steps: [...did] }); } set({ memory: m, doing: "Thinking" });
      }
      finish("That took more steps than I can do in one go. The map shows how far I got. Tell me what to do next.", did);
    } catch (e) { if (!live()) return; const cut = signal.aborted; set({ doing: "", steps: [], error: cut ? "" : (e as Error).message, memory: get().memory.filter((x, i, a) => !(i === a.length - 1 && x.role === "assistant" && x.tool_calls?.length)) }); if (cut) finish("Stopped.", did); else if (!/busy|limit|allowance|switched off|connection/i.test((e as Error).message)) fault(e, "Copilot"); }
  },
  stop: () => { ctl?.abort(); turn++; set((c) => ({ doing: "", steps: [], lines: c.lines[c.lines.length - 1]?.who === "me" ? [...c.lines, { who: "copilot", text: "Stopped." }] : c.lines })); },
  fresh: () => { ctl?.abort(); turn++; set({ hello: "", lines: [], memory: [], doing: "", steps: [], error: "", saved: null, note: "" }); get().greet(); },
  save: async (name) => {
    const { lines, saved } = get(), s = useStudio.getState(); if (!lines.length) return; const title = saved?.title ?? (lines.find((l) => l.who === "me" && !gate(l.text))?.text ?? "Chat").replace(/\s+/g, " ").slice(0, 80), json = { title, lines: lines.slice(-200) };
    try {
      if (saved) { await api(`/api/chats/${saved.id}`, { method: "PUT", json }); return; }
      let p = s.project; if (!p) { const { project } = await api<{ project: { id: string; name: string } }>("/api/projects", { json: { name: name?.trim() || s.site?.name || title, state: s.snapshot() ?? { site: null, design: null } } }); p = project; s.set({ project }); }
      const { chat } = await api<{ chat: { id: string } }>("/api/chats", { json: { ...json, project: p.id } }); set({ saved: { id: chat.id, project: p.id, title }, note: `Saved in ${p.name}. New messages are added on their own.` });
    } catch (e) { set({ error: (e as Error).message }); }
  },
  load: async (id) => { try { const { chat: c } = await api<{ chat: { id: string; title: string; lines: Line[] } }>(`/api/chats/${id}`); ctl?.abort(); turn++; set({ lines: c.lines, memory: c.lines.slice(-12).map((l): Message => (l.who === "me" ? { role: "user", content: l.text.slice(0, 2000) } : { role: "assistant", content: l.text })), saved: { id: c.id, title: c.title, project: useStudio.getState().project?.id ?? "" }, doing: "", steps: [], error: "", note: "" }); } catch (e) { set({ error: (e as Error).message }); } },
  forget: () => set({ saved: null }),
  choose: (m) => { mem.set(MODEL, m); set({ model: m }); },
}));
let facts: Record<string, number> | undefined;
// Another project is another set of chats: what is on screen stays, but is no longer written into the first one.
useStudio.subscribe((s, p) => { if (s.project?.id !== p.project?.id) { const c = useChat.getState(); if (c.saved && c.saved.project !== s.project?.id) useChat.setState({ saved: null, note: "" }); } });
