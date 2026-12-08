"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { boot } from "@/lib/boot";

/** The mark, with its three sheets lifting in turn. Each sheet is its own element, so it keeps moving smoothly while the page is busy. */
export const Sheets = ({ size = 64 }: { size?: number }) => <div className="relative" style={{ width: size, height: size * 1.12 }} aria-hidden>{[["var(--ink)", 0.44, 0.3], ["var(--leaf)", 0.22, 1], ["var(--accent)", 0, 1]].map(([c, y, o], i) => <svg key={i} viewBox="0 0 32 16" className="absolute inset-x-0 animate-lift will-change-transform" style={{ top: `${(y as number) * 100}%`, animationDelay: `${(2 - i) * 130}ms`, opacity: o as number }}><path d="M16 1 2 8l14 7 14-7z" fill={`rgb(${c})`} /></svg>)}</div>;

/** Covers the studio from the first byte until the map has drawn a complete picture. */
export function Curtain() {
  const b = useSyncExternalStore(boot.sub, boot.get, boot.first), [gone, setGone] = useState(false), [slow, setSlow] = useState(false);
  useEffect(() => { if (b.up) { setGone(false); const t = setTimeout(() => setSlow(true), 9000), c = setInterval(boot.creep, 300); return () => { clearTimeout(t); clearInterval(c); }; } const t = setTimeout(() => setGone(true), 600); return () => clearTimeout(t); }, [b.up]);
  if (gone) return null;
  return (
    <div className={`fixed inset-0 z-[60] grid place-items-center bg-bg transition-opacity duration-500 ${b.up ? "" : "pointer-events-none opacity-0"}`} role="status" aria-live="polite">
      <div className="flex w-56 flex-col items-center"><Sheets /><p className="mt-6 text-center font-display font-bold">{b.say}</p>
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(b.at * 100)}><div className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out" style={{ transform: `scaleX(${b.at})` }} /></div>
        <p className={`mt-4 text-center text-sm text-muted transition-opacity duration-500 ${slow && b.up ? "" : "opacity-0"}`}>Your connection is slow. This is quicker the next time.</p></div>
    </div>
  );
}
