"use client";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import type { Theme } from "@/lib/three/palette";

const KEY = "naksha-theme", subs = new Set<() => void>();
const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
export function setTheme(t: Theme) { document.documentElement.dataset.theme = t; try { localStorage.setItem(KEY, t); } catch { /* private mode: the choice lasts for this page */ } subs.forEach((f) => f()); }
export const useTheme = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, () => "light" as Theme);
/** Runs before first paint so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}");document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch(e){document.documentElement.dataset.theme="light"}`;

export function ThemeToggle({ className = "" }: { className?: string }) {
  const t = useTheme(), next = t === "dark" ? "light" : "dark";
  return <button type="button" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} className={`grid h-10 w-10 place-items-center rounded-md text-muted transition-colors hover:bg-ink/5 hover:text-ink ${className}`}>{t === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>;
}
