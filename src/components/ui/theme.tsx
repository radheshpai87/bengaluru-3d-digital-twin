"use client";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_KEY as KEY } from "@/lib/theme-script";
import type { Theme } from "@/lib/three/palette";

const subs = new Set<() => void>();
const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
export function setTheme(t: Theme) { document.documentElement.dataset.theme = t; try { localStorage.setItem(KEY, t); } catch { /* private mode: the choice lasts for this page */ } subs.forEach((f) => f()); }
export const useTheme = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, () => "light" as Theme);

export function ThemeToggle({ className = "" }: { className?: string }) {
  const t = useTheme(), next = t === "dark" ? "light" : "dark";
  return <button type="button" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} className={`grid h-10 w-10 place-items-center rounded-md text-muted transition-colors hover:bg-ink/5 hover:text-ink ${className}`}>{t === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>;
}
/** The same switch with both choices written out, for pages with room for it. */
export function ThemeChoice() {
  const t = useTheme();
  return <div role="radiogroup" aria-label="Light or dark mode" className="flex rounded-md border border-line bg-panel p-0.5">{([["light", "Light", Sun], ["dark", "Dark", Moon]] as const).map(([v, l, I]) => <button key={v} type="button" role="radio" aria-checked={t === v} aria-label={l} onClick={() => setTheme(v)} className={`flex h-8 items-center gap-1.5 rounded px-2.5 text-[13px] font-semibold transition-colors ${t === v ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}><I size={15} /><span className="hidden sm:inline">{l}</span></button>)}</div>;
}
