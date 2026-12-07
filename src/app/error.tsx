"use client";
import { Mark } from "@/components/ui/bits";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><div className="mx-auto w-fit"><Mark size={48} /></div><h1 className="mt-6 text-3xl font-bold">This page stopped working</h1><p className="mx-auto mt-2 max-w-sm text-muted">Saved projects are safe. Try again, and reload the page if it happens twice.</p><button type="button" onClick={reset} className="btn-primary mt-6">Try again</button></div></main>;
}
