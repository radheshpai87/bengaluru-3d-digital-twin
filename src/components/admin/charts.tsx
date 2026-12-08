"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

export const nf = (n: number) => n.toLocaleString("en-IN");
const day = (d: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { ...o, timeZone: "UTC" });
const nice = (m: number) => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 4, 5, 10].map((k) => k * p).find((v) => v >= m)!; };

/** One column a day. Point at it, or use the arrow keys, for the number. */
export function Days({ title, data, total }: { title: string; data: [string, number][]; total: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(600), [at, set] = useState<number | null>(null), H = 150, L = 34, B = 20, top = nice(Math.max(...data.map((d) => d[1]), 1)), step = (w - L) / data.length, bar = Math.max(2, Math.min(24, step - 2)), y = (v: number) => H - B - ((H - B - 8) * v) / top, hit = at === null ? null : data[at];
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(200, e.contentRect.width))); o.observe(box.current!); return () => o.disconnect(); }, []);
  const ticks = data.length <= 7 ? data.map((_, i) => i) : [0, Math.round((data.length - 1) / 3), Math.round(((data.length - 1) * 2) / 3), data.length - 1];
  return (
    <figure className="sheet min-w-0 p-4 shadow-none"><figcaption className="flex items-baseline justify-between gap-3"><span className="text-sm font-bold">{title}</span><span className="num text-sm text-muted">{hit ? <><b className="text-ink">{nf(hit[1])}</b> on {day(hit[0], { weekday: "short", day: "numeric", month: "short" })}</> : total}</span></figcaption>
      <div ref={box} className="mt-3"><svg width={w} height={H} role="img" tabIndex={0} aria-label={`${title} per day. ${data.slice(-7).map(([d, v]) => `${day(d)}: ${v}`).join(", ")}`} className="block touch-pan-y"
        onPointerMove={(e) => { const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / step); set(i >= 0 && i < data.length ? i : null); }} onPointerLeave={() => set(null)} onBlur={() => set(null)} onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); set((v) => Math.max(0, Math.min(data.length - 1, (v ?? data.length) + (e.key === "ArrowLeft" ? -1 : 1)))); } }}>
        {[0, top / 2, top].map((v) => <g key={v}><line x1={L} x2={w} y1={y(v)} y2={y(v)} stroke="rgb(var(--line))" /><text x={L - 8} y={y(v) + 4} textAnchor="end" className="num fill-muted text-[11px]">{nf(v)}</text></g>)}
        {data.map(([d, v], i) => { const x = L + i * step + (step - bar) / 2, h = H - B - y(v), r = Math.min(4, bar / 2, h); return v > 0 && <path key={d} d={`M${x},${H - B}v${-(h - r)}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z`} fill="rgb(var(--leaf))" opacity={at === null || at === i ? 1 : 0.35} />; })}
        {ticks.map((i) => <text key={i} x={L + i * step + step / 2} y={H - 4} textAnchor={data.length > 7 && i === 0 ? "start" : data.length > 7 && i === data.length - 1 ? "end" : "middle"} className="fill-muted text-[11px]">{day(data[i][0])}</text>)}
      </svg></div></figure>
  );
}
/** Names with a bar each, longest first. */
export function Ranked({ title, rows, empty = "Nothing counted yet" }: { title: string; rows: [string, number][]; empty?: string }) {
  const r = rows.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]), max = r[0]?.[1] ?? 1;
  return <section className="sheet min-w-0 p-4 shadow-none"><h3 className="text-sm font-bold">{title}</h3>{r.length ? <dl className="mt-3 space-y-2.5">{r.map(([k, v]) => <div key={k}><div className="flex justify-between gap-3 text-sm"><dt className="truncate">{k}</dt><dd className="num font-medium">{nf(v)}</dd></div><div className="mt-1 h-1.5 rounded-sm bg-ink/5"><div className="h-full rounded-r-sm bg-leaf" style={{ width: `${Math.max(1, (v / max) * 100)}%` }} /></div></div>)}</dl> : <p className="mt-3 text-sm text-muted">{empty}</p>}</section>;
}
export function Tile({ label, value, was, span }: { label: string; value: number; /** The same count for the period before. Leave out where there is none. */ was?: number | null; span?: string }) {
  const d = was ? Math.round(((value - was) / was) * 100) : null;
  return <div className="sheet p-4 shadow-none"><p className="text-sm text-muted">{label}</p><p className="num mt-1 font-display text-3xl font-bold">{nf(value)}</p><p className="mt-1 text-[13px] text-muted">{d === null ? span : `${d > 0 ? "+" : ""}${d}% on the ${span}`}</p></div>;
}
