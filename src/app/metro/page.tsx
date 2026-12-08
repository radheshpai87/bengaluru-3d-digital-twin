import type { Metadata } from "next";
import Link from "next/link";
import { Frame, Text } from "@/components/site/Frame";
import { metro, type Station } from "@/lib/server/metro";
import { crumbs, ld, pageMeta } from "@/lib/site-info";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMeta("/metro", "Namma Metro station areas compared", "What surrounds each Namma Metro station in Bengaluru: buildings, trees, ground heat and floor area within 500 m.");
const pc = (v: number) => `${Math.round(v * 100)}%`;
export default async function Page() {
  const { stations, built } = await metro(), by = (f: (s: Station) => number) => [...stations].sort((a, b) => f(b) - f(a)).slice(0, 3), T = ({ t, l, v }: { t: string; l: Station[]; v: (s: Station) => string }) => <div className="rounded-sheet border border-line bg-panel p-5"><h2 className="font-bold">{t}</h2><ol className="mt-2 space-y-1 text-sm">{l.map((s) => <li key={s.slug} className="flex justify-between gap-3"><Link className="link" href={`/metro/${s.slug}`}>{s.name}</Link><span className="num text-muted">{v(s)}</span></li>)}</ol></div>;
  return (
    <Frame wide trail={[["Home", "/"]]}><script type="application/ld+json" dangerouslySetInnerHTML={ld(crumbs([["Home", "/"], ["Metro station areas", "/metro"]]))} />
      <h1 className="max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl">What surrounds each Namma Metro station</h1><div className="max-w-2xl"><Text>The 500 metres around {stations.length || "every"} stations in Bengaluru, measured the same way from open data, so you can compare them.</Text></div>
      {!stations.length ? <Text>The station data has not been built on this server yet.</Text> : <>
        <div className="mt-8 grid gap-4 md:grid-cols-3"><T t="Greenest" l={by((s) => s.green)} v={(s) => `${pc(s.green)} green`} /><T t="Most built up" l={by((s) => s.far)} v={(s) => `${s.far.toFixed(2)} floor area`} /><T t="Hottest ground" l={by((s) => s.heat)} v={(s) => `${s.heat} °C`} /></div>
        <div className="mt-10 overflow-x-auto"><table className="w-full min-w-[46rem] text-left text-sm"><thead><tr className="border-b border-ink text-xs text-muted">{["Station", "Line", "Buildings", "Typical height", "Floor area ratio", "Trees", "Green", "Ground heat"].map((h, i) => <th key={h} scope="col" className={`py-2 pr-4 font-semibold ${i > 1 ? "text-right" : ""}`}>{h}</th>)}</tr></thead><tbody>{stations.map((s) => <tr key={s.slug} className="border-b border-line/70"><th scope="row" className="py-2.5 pr-4 font-semibold"><Link className="link" href={`/metro/${s.slug}`}>{s.name}</Link></th><td className="pr-4 text-muted">{s.lines.map((l) => l.name).join(", ") || "–"}</td>{[s.buildings.toLocaleString("en-IN"), `${s.height} m`, s.far.toFixed(2), s.trees.toLocaleString("en-IN"), pc(s.green), `${s.heat} °C`].map((v, i) => <td key={i} className="num pr-4 text-right">{v}</td>)}</tr>)}</tbody></table></div>
        <Text>Floor area ratio here is estimated floor space over all land in the circle, streets included. Ground heat is the surface on clear mornings from March to May 2026, not the air. Greenness is from January to April 2026. Data built {built}. © OpenStreetMap contributors, Overture Maps, Google, Meta and WRI, USGS, Copernicus, BMTC.</Text></>}</Frame>
  );
}
