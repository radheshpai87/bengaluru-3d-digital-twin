"use client";
import { useState } from "react";
import { Logo } from "@/components/ui/bits";
import { api } from "@/lib/store";

export default function Welcome({ email }: { email: string }) {
  const [v, set] = useState({ email: "", a: "", b: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (v.a !== v.b) return setErr("The two passwords are not the same."); setBusy(true); setErr(""); try { const r = await api<{ admin: boolean }>("/api/auth/welcome", { json: { email: v.email, password: v.a } }); location.assign(r.admin ? "/admin" : "/studio"); } catch (x) { setErr((x as Error).message); setBusy(false); } };
  const F = (k: keyof typeof v, label: string, type: string, ac: string, hint?: string) => <div><label htmlFor={k} className="mb-1.5 block text-sm font-semibold">{label}</label><input id={k} type={type} autoComplete={ac} required minLength={type === "password" ? 12 : undefined} value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} className="field" />{hint && <p className="mt-1.5 text-[13px] text-muted">{hint}</p>}</div>;
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-10"><form onSubmit={go} className="w-full max-w-sm"><Logo /><h1 className="mt-8 text-3xl font-bold">Make this account yours</h1><p className="mt-2 leading-relaxed text-muted">You signed in with a temporary password. Choose your own before you go on. After this, only the new one works.</p>
      <div className="mt-8 space-y-4">{F("email", "Your email", "email", "username", `You sign in with this from now on, in place of ${email}.`)}{F("a", "New password", "password", "new-password", "At least 12 characters. Use one you do not use anywhere else.")}{F("b", "The same password again", "password", "new-password")}</div>
      {err && <p role="alert" className="mt-4 rounded-md bg-bad/10 px-3 py-2.5 text-sm text-bad">{err}</p>}<button disabled={busy} className="btn-primary mt-6 h-11 w-full">{busy ? "One moment…" : "Save and continue"}</button></form></main>
  );
}
