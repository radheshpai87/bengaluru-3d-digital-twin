"use client";
import { useState } from "react";
import { getLang } from "@/lib/i18n";
import { SPEED_BANDS, type Climate } from "@/lib/geo/climate";

const DIR = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The first letter of a month in the language in use. Three months start with J, so this cannot be translated letter by letter. */
const initial = (i: number) => { const l = getLang(); return l === "en" ? MON[i][0] : new Intl.DateTimeFormat(l, { month: "narrow", timeZone: "UTC" }).format(Date.UTC(2026, i, 15)); };
const BLUES = ["#b9d9e6", "#83bcd2", "#4c99b8", "#21728f", "#0d4a63"], band = (i: number) => (i + 1 < SPEED_BANDS.length ? `${SPEED_BANDS[i]}–${SPEED_BANDS[i + 1]} m/s` : `${SPEED_BANDS[i]}+ m/s`);

/** Bars point to where the wind comes from; length is the share of hours. One hue, darker is faster. */
export function WindRose({ c }: { c: Climate }) {
  const tot = c.rose.map((b) => b.reduce((a, x) => a + x, 0)), max = Math.max(...tot), [on, setOn] = useState<number | null>(null), top = tot.indexOf(max), k = on ?? top, R = 84, r0 = 10;
  const arc = (i: number, a: number, b: number) => { const t = (i * 22.5 - 90) * (Math.PI / 180), h = 0.16, q = (r: number, s: number) => `${(Math.cos(t + s * h) * r).toFixed(1)} ${(Math.sin(t + s * h) * r).toFixed(1)}`; return `M${q(a, -1)}L${q(b, -1)}A${b} ${b} 0 0 1 ${q(b, 1)}L${q(a, 1)}A${a} ${a} 0 0 0 ${q(a, -1)}Z`; };
  return (
    <figure><svg viewBox="-110 -106 220 212" className="mx-auto w-full max-w-[250px]" role="img" aria-label={`Wind rose. Most wind comes from the ${DIR[top]}, ${(max * 100).toFixed(0)}% of hours.`}>
      {[0.5, 1].map((x) => <circle key={x} r={r0 + (R - r0) * x} fill="none" stroke="rgb(var(--line))" />)}
      {c.rose.map((bs, i) => { let a = r0; return <g key={i} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} opacity={on === null || on === i ? 1 : 0.4}><path d={arc(i, r0, R)} fill="transparent" />{bs.map((v, j) => { const b = a + (v / max) * (R - r0), d = b - a > 0.4 ? arc(i, a, b) : ""; a = b; return d && <path key={j} d={d} fill={BLUES[j]} stroke="rgb(var(--panel))" strokeWidth=".7" />; })}</g>; })}
      {["N", "E", "S", "W"].map((d, i) => <text key={d} x={[0, 99, 0, -99][i]} y={[-92, 4, 100, 4][i]} textAnchor="middle" fontSize="11" fontWeight="600" fill="rgb(var(--muted))">{d}</text>)}
    </svg>
      <figcaption className="num mt-1 text-center text-[13px]"><b>{DIR[k]}</b> <span className="text-muted">{(tot[k] * 100).toFixed(1)}% of hours</span></figcaption>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1">{SPEED_BANDS.map((_, i) => <li key={i} className="flex items-center gap-1.5 text-[11px] text-muted"><span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: BLUES[i] }} />{band(i)}</li>)}</ul></figure>
  );
}
export function RainBars({ c }: { c: Climate }) {
  const max = Math.max(...c.months.map((m) => m.rain)), [on, setOn] = useState<number | null>(null), k = on ?? c.months.findIndex((m) => m.rain === max), m = c.months[k];
  return (
    <figure><figcaption className="num mb-1 flex justify-between text-[13px]"><span><b>{MON[k]}</b> <span className="text-muted">{m.rain} mm</span></span><span className="text-muted">{m.tMin}–{m.tMax} °C</span></figcaption>
      <svg viewBox="0 0 240 92" className="w-full" role="img" aria-label={`Average monthly rainfall, highest in ${MON[c.months.findIndex((x) => x.rain === max)]} at ${max} mm.`}>
        <line x1="0" x2="240" y1="76.5" y2="76.5" stroke="rgb(var(--line))" />
        {c.months.map((x, i) => { const h = Math.max(1.5, (x.rain / max) * 70), X = i * 20 + 3; return <g key={i} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)}><rect x={i * 20} width="20" height="92" fill="transparent" /><path d={`M${X} 76V${76 - h + Math.min(3, h)}q0-3 3-3h8q3 0 3 3V76z`} fill="rgb(var(--sky))" opacity={on === null || on === i ? 1 : 0.45} /><text x={i * 20 + 10} y="89" fontSize="8.5" textAnchor="middle" fill="rgb(var(--muted))">{initial(i)}</text></g>; })}
      </svg></figure>
  );
}
