"use client";
import { Mark } from "@/components/ui/bits";
import { forgetTiles } from "@/lib/geo/range";
import { api } from "@/lib/store";

export default function Again() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><div className="mx-auto w-fit"><Mark size={48} /></div><h1 className="mt-6 text-3xl font-bold">Sign in again</h1><p className="mx-auto mt-2 max-w-sm text-muted">The admin panel needs a sign-in from the last 12 hours.</p><button type="button" onClick={() => api("/api/auth/logout", { json: {} }).finally(forgetTiles).finally(() => location.assign("/login?next=/admin"))} className="btn-primary mt-6">Sign in again</button></div></main>;
}
