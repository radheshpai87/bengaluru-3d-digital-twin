"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui/bits";
import { api } from "@/lib/store";

export default function Reset() {
  const [token, setToken] = useState<string | null>(null), [pw, set] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState(false);
  useEffect(() => { setToken(location.hash.slice(1)); history.replaceState(null, "", "/reset"); }, []); // out of the address bar and the history at once
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(""); try { await api("/api/auth/reset", { json: { token, password: pw } }); setDone(true); } catch (x) { setErr((x as Error).message); setBusy(false); } };
  return (
    <main className="grid min-h-dvh place-items-center px-6"><div className="w-full max-w-sm"><Link href="/" aria-label="Naksha 3D home"><Logo /></Link>
      {done ? <><h1 className="mt-8 text-3xl font-bold">Password changed</h1><p className="mt-2 text-muted">You have been signed out everywhere. Sign in with the new one.</p><Link href="/login" className="btn-primary mt-6 h-11 w-full">Sign in</Link></>
        : token === "" ? <><h1 className="mt-8 text-3xl font-bold">This link is not complete</h1><p className="mt-2 text-muted">Open it exactly as it was sent to you, or ask for a new one.</p></>
        : <form onSubmit={go}><h1 className="mt-8 text-3xl font-bold">Choose a new password</h1><label htmlFor="npw" className="mb-1.5 mt-8 block text-sm font-semibold">New password</label><input id="npw" type="password" autoComplete="new-password" required minLength={10} value={pw} onChange={(e) => set(e.target.value)} className="field" aria-describedby="nph" /><p id="nph" className="mt-1.5 text-[13px] text-muted">At least 10 characters.</p>{err && <p role="alert" className="mt-4 rounded-md bg-bad/10 px-3 py-2.5 text-sm text-bad">{err}</p>}<button disabled={busy || !token} className="btn-primary mt-5 h-11 w-full">{busy ? "One moment…" : "Save password"}</button></form>}
    </div></main>
  );
}
