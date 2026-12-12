"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getLang } from "@/lib/i18n";

export const nf = (n: number) => n.toLocaleString("en-IN");
export const short = (n: number) => (n >= 1e7 ? `${(n / 1e7).toFixed(1)} Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(1)} L` : nf(n));
export type Series = [day: string, n: number][];
const day = (d: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { ...o, timeZone: "UTC" });
const nice = (m: number) => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 4, 5, 10].map((k) => k * p).find((v) => v >= m)!; };
function useWidth() { const box = useRef<HTMLDivElement>(null), [w, set] = useState(600); useEffect(() => { const o = new ResizeObserver(([e]) => set(Math.max(160, e.contentRect.width))); o.observe(box.current!); return () => o.disconnect(); }, []); return [box, w] as const; }

/** One line over the days, with the area under it washed in. Point at it, or use the arrow keys, for the number. */
export function Line({ data, label, height = 240 }: { data: Series; label: string; height?: number }) {
  const [box, w] = useWidth(), [at, set] = useState<number | null>(null), L = 40, B = 22, T = 10, top = nice(Math.max(...data.map((d) => d[1]), 1)), x = (i: number) => L + (data.length > 1 ? (i * (w - L - 8)) / (data.length - 1) : 0), y = (v: number) => T + (height - B - T) * (1 - v / top), pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d[1]).toFixed(1)}`).join("L"), hit = at === null ? null : data[at], n = data.length, ticks = n <= 8 ? data.map((_, i) => i) : [0, 1, 2, 3, 4].map((k) => Math.round((k * (n - 1)) / 4));
  return (<div ref={box} className="relative"><svg width={w} height={height} role="img" tabIndex={0} aria-label={`${label}. ${data.slice(-7).map(([d, v]) => `${day(d)}: ${v}`).join(", ")}`} className="block touch-pan-y" onPointerMove={(e) => { const i = Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / (w - L - 8)) * (n - 1)); set(i >= 0 && i < n ? i : null); }} onPointerLeave={() => set(null)} onBlur={() => set(null)} onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); set((v) => Math.max(0, Math.min(n - 1, (v ?? n) + (e.key === "ArrowLeft" ? -1 : 1)))); } }}>
    {[0, top / 4, top / 2, (top * 3) / 4, top].map((v) => <g key={v}><line x1={L} x2={w} y1={y(v)} y2={y(v)} stroke="rgb(var(--line))" strokeOpacity={v ? 0.6 : 1} />{Number.isInteger(v) && <text x={L - 8} y={y(v) + 4} textAnchor="end" className="num fill-muted text-[11px]">{short(v)}</text>}</g>)}
    <path d={`M${x(0)},${y(0)}L${pts}L${x(n - 1)},${y(0)}Z`} fill="rgb(var(--leaf))" opacity={0.1} /><path d={`M${pts}`} fill="none" stroke="rgb(var(--leaf))" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    {at !== null && hit && <><line x1={x(at)} x2={x(at)} y1={T} y2={height - B} stroke="rgb(var(--ink))" strokeOpacity={0.35} /><circle cx={x(at)} cy={y(hit[1])} r={5} fill="rgb(var(--leaf))" stroke="rgb(var(--panel))" strokeWidth={2} /></>}
    {ticks.map((i) => <text key={i} x={x(i)} y={height - 4} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-muted text-[11px]">{day(data[i][0])}</text>)}</svg>
    {at !== null && hit && <div className="pointer-events-none absolute top-1 rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs shadow-sheet" style={{ left: Math.min(w - 130, Math.max(L, x(at) + 10)) }}><span className="text-muted">{day(hit[0], { weekday: "short", day: "numeric", month: "short" })}</span><b className="num ml-2 text-sm">{nf(hit[1])}</b></div>}</div>);
}
/** A small trend inside a figure card. The card carries the number, so this carries only the shape. */
export function Spark({ data }: { data: Series }) { const m = Math.max(...data.map((d) => d[1]), 1), n = Math.max(1, data.length - 1); return <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-8 w-full" aria-hidden><path d={`M${data.map((d, i) => `${((i / n) * 100).toFixed(1)},${(26 - (d[1] / m) * 23).toFixed(1)}`).join("L")}`} fill="none" stroke="rgb(var(--leaf))" strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>; }
export function Tile({ label, value, was, hint, trend, icon }: { label: string; value: number | string; /** The same count for the period before. */ was?: number | null; hint: string; trend?: Series; icon: ReactNode }) {
  const d = was && typeof value === "number" ? Math.round(((value - was) / was) * 100) : null;
  return <div className="sheet flex min-w-0 flex-col p-4 shadow-none"><div className="flex items-center justify-between text-muted"><span className="text-[13px] font-medium">{label}</span>{icon}</div><p className="num mt-2 font-display text-[1.75rem] font-bold leading-none">{typeof value === "number" ? short(value) : value}</p><p className="mt-2 text-xs text-muted">{d !== null && <b className={`num mr-1.5 ${d >= 0 ? "text-leaf" : "text-bad"}`}>{d > 0 ? "+" : ""}{d}%</b>}{hint}</p>{trend && <div className="-mx-1 mt-auto pt-3"><Spark data={trend} /></div>}</div>;
}
export const Card = ({ title, aside, children, className = "" }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) => <section className={`sheet min-w-0 p-4 shadow-none md:p-5 ${className}`}><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-[15px] font-bold">{title}</h2>{aside}</div>{children}</section>;
/** Names with a bar each, longest first. */
export function Ranked({ rows, empty = "Nothing counted yet", max: most }: { rows: [string, number][]; empty?: string; max?: number }) {
  const r = rows.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, most), max = r[0]?.[1] ?? 1;
  return r.length ? <dl className="space-y-3">{r.map(([k, v]) => <div key={k}><div className="flex justify-between gap-3 text-sm"><dt className="truncate">{k}</dt><dd className="num font-medium">{nf(v)}</dd></div><div className="mt-1.5 h-1.5 rounded-sm bg-ink/5"><div className="h-full rounded-r-sm bg-leaf" style={{ width: `${Math.max(1, (v / max) * 100)}%` }} /></div></div>)}</dl> : <p className="text-sm text-muted">{empty}</p>;
}
/** How far people get, each step as a share of the first. */
export function Steps({ rows }: { rows: [string, number][] }) { const first = Math.max(1, rows[0][1]); return <ol className="space-y-2">{rows.map(([k, v], i) => <li key={k} className="relative overflow-hidden rounded-md bg-ink/5"><div className="absolute inset-y-0 left-0 bg-leaf/20" style={{ width: `${Math.min(100, (v / first) * 100)}%` }} /><div className="relative flex items-baseline justify-between gap-3 px-3 py-2.5 text-sm"><span>{k}</span><span className="num"><b>{nf(v)}</b>{i > 0 && <span className="ml-2 text-xs text-muted">{Math.round((v / first) * 100)}%</span>}</span></div></li>)}</ol>; }
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** "Sun" would be read as the sun, so the language in use names the day itself. */
const weekday = (d: number) => { const l = getLang(); return l === "en" ? DAYS[d] : new Intl.DateTimeFormat(l, { weekday: "short", timeZone: "UTC" }).format(Date.UTC(2026, 1, 1 + d)); };
/** When people come: a square for each hour of the week, darker when busier. */
export function Week({ counts }: { counts: Record<string, number> }) {
  const [at, set] = useState<string | null>(null), max = Math.max(1, ...Object.values(counts)), hour = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? "am" : "pm"}`, all = Object.values(counts).some((n) => n > 0);
  return (<div><div className="grid grid-cols-[2.2rem_repeat(24,minmax(0,1fr))] gap-[2px]" role="img" aria-label="Page views by weekday and hour" onPointerLeave={() => set(null)}>{[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="contents"><span className="self-center text-[11px] text-muted" translate="no">{weekday(d)}</span>{Array.from({ length: 24 }, (_, h) => { const n = counts[`${d}-${h}`] ?? 0; return <span key={h} onPointerEnter={() => set(`${DAYS[d]}, ${hour(h)}: ${nf(n)}`)} className="aspect-square rounded-[2px] bg-leaf" style={{ opacity: n ? 0.18 + 0.82 * (n / max) : 0.06 }} />; })}</div>)}<span />{Array.from({ length: 24 }, (_, h) => <span key={h} className="text-center text-[10px] text-muted">{h % 6 ? "" : hour(h).replace(" ", "")}</span>)}</div><p className="mt-2 min-h-5 text-xs text-muted">{at ?? (all ? "Point at a square for its count. Times are in India." : "Fills in as people visit.")}</p></div>);
}
