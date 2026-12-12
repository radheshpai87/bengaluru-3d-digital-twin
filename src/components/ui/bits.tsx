"use client";
import type { ReactNode } from "react";

export function Logo({ className = "" }: { className?: string }) {
  return <span className={`inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight ${className}`}><Mark /><span>Naksha 3D</span></span>;
}
/** Three survey sheets, stacked: the product's exploded view in miniature. */
export const Mark = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden><path d="M16 17 3 23.5 16 30l13-6.5z" fill="rgb(var(--ink))" opacity=".28" /><path d="M16 10 3 16.5 16 23l13-6.5z" fill="rgb(var(--leaf))" /><path d="M16 2 3 8.5 16 15l13-6.5z" fill="rgb(var(--accent))" /></svg>
);
export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="group flex w-full items-center justify-between gap-4 rounded-md py-2 text-left">
      <span className="min-w-0"><span className={`block text-sm transition-colors ${on ? "text-ink" : "text-muted group-hover:text-ink"}`}>{label}</span>{hint && <span className="block text-xs leading-snug text-muted">{hint}</span>}</span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-line"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-panel shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} /></span>
    </button>
  );
}
export function Slider({ label, value, min, max, step = 1, onChange, show, slim }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string; /** Name, slider and value on one line. */ slim?: boolean }) {
  const bar = <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} style={{ "--v": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />;
  if (slim) return <label className="grid min-h-8 grid-cols-[6.6rem_minmax(0,1fr)_3.7rem] items-center gap-2 py-0.5 text-sm"><span className="text-[13px] leading-tight text-muted [overflow-wrap:anywhere]">{label}</span>{bar}<span className="num whitespace-nowrap text-right font-semibold">{show ?? value}</span></label>;
  return (
    <label className="block"><span className="flex items-baseline justify-between text-sm"><span className="text-muted">{label}</span><span className="num font-semibold">{show ?? value}</span></span>
      {bar}</label>
  );
}
export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)} className={`h-8 rounded-md border px-3 text-[13px] font-medium transition-colors ${value === o.v ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-ink/40 hover:text-ink"}`}>{o.label}</button>)}
    </div>
  );
}
export const Section = ({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) => (
  <section className="border-t border-line py-4 first:border-0 first:pt-0"><div className="mb-2 flex items-baseline justify-between gap-3"><h3 className="text-sm font-bold">{title}</h3>{aside}</div>{children}</section>
);
export const Row = ({ k, v, tone }: { k: string; v: ReactNode; tone?: string }) => (
  <div className="flex items-baseline justify-between gap-4 py-1 text-sm"><dt className="text-muted">{k}</dt><dd className={`num text-right font-medium ${tone ?? ""}`}>{v}</dd></div>
);
export const Swatch = ({ color, children }: { color: string; children: ReactNode }) => <li className="flex items-center gap-2 text-[13px] text-muted"><span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: color }} />{children}</li>;
export const Note = ({ children }: { children: ReactNode }) => <p className="text-[13px] leading-relaxed text-muted">{children}</p>;
