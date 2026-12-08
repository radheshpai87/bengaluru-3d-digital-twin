"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "@/lib/store";
import { PROVIDERS, type ProviderId } from "@/lib/oauth";
import { Shot } from "./site/Shot";
import { fetchStudio, whenIdle } from "./studio/ahead";
import { Brand } from "./ui/brands";
import { Logo } from "./ui/bits";
import { ThemeToggle } from "./ui/theme";

export default function AuthForm({ next, create, open, contact, social, error }: { next: string; create: boolean; /** New accounts can be made. */ open: boolean; contact: string; social: ProviderId[]; error: string }) {
  const [isNew, setNew] = useState(create), [v, set] = useState({ name: "", email: "", password: "" }), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(error);
  useEffect(() => whenIdle(fetchStudio, 2000), []); // the map comes next
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(""); try { const r = await api<{ welcome?: boolean }>(isNew ? "/api/auth/signup" : "/api/auth/login", { json: isNew ? v : { email: v.email, password: v.password } }); location.assign(r.welcome ? "/welcome" : next); } catch (x) { setErr((x as Error).message); setBusy(false); } };
  const F = (k: "name" | "email", label: string, type: string, ac: string) => <div><label htmlFor={k} className="mb-1.5 block text-sm font-semibold">{label}</label><input id={k} type={type} autoComplete={ac} required value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} className="field" /></div>;
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block"><Shot name="walk" alt="A Bengaluru street in the 3D model, seen at eye level" sizes="55vw" className="object-cover" /><p className="absolute bottom-8 left-8 max-w-sm rounded-sheet bg-panel px-5 py-4 font-display text-xl font-bold leading-snug">A street in Bengaluru, at eye level, from open data.</p></div>
      <div className="flex flex-col px-6 py-5 sm:px-12"><div className="flex items-center justify-between"><Link href="/" aria-label="Naksha 3D home"><Logo /></Link><ThemeToggle /></div>
        <div className="m-auto w-full max-w-sm py-10"><h1 className="text-3xl font-bold">{isNew ? "Create your account" : "Welcome back"}</h1><p className="mt-2 text-muted">{isNew ? "It is free, and opens the map, your saved sites and the copilot." : "Sign in to open the map."}</p>
          {social.length > 0 && <div className="mt-8"><div className={`grid gap-2.5 ${social.length > 3 ? "grid-cols-2" : ""}`}>{social.map((id) => <a key={id} href={`/api/auth/oauth/${id}?next=${encodeURIComponent(next)}`} className="btn-line h-11 w-full justify-center gap-2.5"><Brand id={id} />{social.length > 3 ? PROVIDERS[id].label : `Continue with ${PROVIDERS[id].label}`}</a>)}</div><p className="mt-6 flex items-center gap-3 text-[13px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p></div>}
          <form onSubmit={submit} className={`${social.length ? "mt-5" : "mt-8"} space-y-4`}><AnimatePresence initial={false}>{isNew && <motion.div key="n" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="-m-1 overflow-hidden p-1">{F("name", "Name", "text", "name")}</motion.div>}</AnimatePresence>{F("email", "Email", "email", "email")}
            <div><label htmlFor="pw" className="mb-1.5 block text-sm font-semibold">Password</label><div className="relative"><input id="pw" type={show ? "text" : "password"} autoComplete={isNew ? "new-password" : "current-password"} required minLength={isNew ? 10 : 1} value={v.password} onChange={(e) => set({ ...v, password: e.target.value })} className="field pr-11" aria-describedby={isNew ? "pwh" : undefined} /><button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-0 top-0 grid h-11 w-11 place-items-center text-muted hover:text-ink">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{isNew && <p id="pwh" className="mt-1.5 text-[13px] text-muted">At least 10 characters.</p>}</div>
            {err && <p role="alert" className="rounded-md bg-bad/10 px-3 py-2.5 text-sm text-bad">{err}</p>}<button disabled={busy} className="btn-primary h-11 w-full">{busy ? "One moment…" : isNew ? "Create account" : "Sign in"}</button></form>
          {open ? <p className="mt-6 text-sm text-muted">{isNew ? "Already have an account?" : "New here?"} <button type="button" onClick={() => { setNew(!isNew); setErr(""); }} className="link -my-2 py-2 font-semibold text-ink">{isNew ? "Sign in" : "Create an account"}</button></p> : <p className="mt-6 text-sm text-muted">New accounts are closed for now.</p>}{!isNew && contact && <p className="mt-3 text-sm text-muted">Forgot your password? <a href={`mailto:${contact}?subject=Naksha%203D%20password`} className="link">Ask for a reset link</a></p>}{isNew && <p className="mt-4 text-[13px] text-muted">By creating an account you agree to the <Link href="/terms" className="link">terms</Link>. See what we keep in <Link href="/privacy" className="link">privacy</Link>.</p>}</div></div>
    </main>
  );
}
