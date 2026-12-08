/* eslint-disable @next/next/no-img-element -- one small picture, already sized */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Frame, H2, Text } from "@/components/site/Frame";
import { Row } from "@/components/ui/bits";
import { metro, station, type Station } from "@/lib/server/metro";
import { crumbs, ld, pageMeta } from "@/lib/site-info";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const nf = (n: number) => n.toLocaleString("en-IN"), pc = (v: number) => `${Math.round(v * 100)}%`, named = (s: Station) => (/metro|station/i.test(s.name) ? s.name : `${s.name} metro station`);
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await station((await params).slug); if (!s) return { title: "Station not found", robots: { index: false } };
  return pageMeta(`/metro/${s.slug}`, `Around ${named(s)}, Bengaluru`, `Within 500 m of ${named(s)}: ${nf(s.buildings)} buildings, ${nf(s.trees)} trees, ${pc(s.green)} green cover and ${s.bus} bus stops. See it in 3D.`, { image: { url: `/metro/plan/${s.slug}.jpg`, width: 800, height: 800, type: "image/jpeg", alt: `Plan of the 500 m around ${named(s)}` } });
}
/** "greener than most", from where the station stands among the others. */
const stand = (rank: number, n: number, more: string, less: string) => (rank <= n * 0.2 ? `${more} than most station areas in the city` : rank > n * 0.8 ? `${less} than most station areas in the city` : "about average for a station area");
export default async function Page({ params }: Props) {
  const { stations, built } = await metro(), s = await station((await params).slug); if (!s) notFound(); const n = stations.length, shut = s.lines.filter((l) => !l.open), open = s.lines.filter((l) => l.open), P = s.places, studio = `/studio?lon=${s.lon}&lat=${s.lat}&r=500&name=${encodeURIComponent(s.name)}`;
  return (
    <Frame wide trail={[["Home", "/"], ["Metro station areas", "/metro"]]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld({ "@graph": [crumbs([["Home", "/"], ["Metro station areas", "/metro"], [s.name, `/metro/${s.slug}`]]), { "@type": "TrainStation", name: named(s), alternateName: s.kn ?? undefined, geo: { "@type": "GeoCoordinates", latitude: s.lat, longitude: s.lon }, containedInPlace: { "@type": "City", name: "Bengaluru" } }] })} />
      <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr]"><div>
        <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">Around {named(s)}</h1>{s.kn && <p lang="kn" className="mt-2 text-xl text-muted">{s.kn}</p>}
        <p className="mt-4 flex flex-wrap gap-2">{s.lines.map((l) => <span key={l.name} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />{l.name} Line{l.underground ? ", underground" : ""}{l.open ? "" : ", not open yet"}</span>)}</p>
        <Text>{nf(s.buildings)} buildings stand within 500 metres{open.length ? "" : shut.length ? " of this station, which OpenStreetMap shows as still being built" : ""}. They cover {pc(s.covered)} of the ground and are typically {s.height} m tall, with {s.tall === 1 ? "one" : nf(s.tall)} above 15 m. That is {stand(s.rank.far, n, "more floor space", "less floor space")}.</Text>
        <Text>We detected {nf(s.trees)} trees, and {pc(s.green)} of the circle is clearly green in the dry season: {stand(s.rank.green, n, "greener", "less green")}. On clear mornings from March to May the ground reaches about {s.heat} °C, {stand(s.rank.heat, n, "hotter", "cooler")}.</Text>
        <div className="mt-7 flex flex-wrap gap-3"><Link href={studio} className="btn-primary h-12 px-6 text-base">See it in 3D</Link><Link href="/setback-calculator" className="btn-line h-12 px-6 text-base">Work out setbacks</Link></div><p className="mt-2 text-sm text-muted">The 3D map needs a free account.</p></div>
        <figure><img src={`/metro/plan/${s.slug}.jpg`} alt={`Plan of the 500 metres around ${named(s)}, with buildings, streets, trees and the metro line. North is up.`} width={800} height={800} fetchPriority="high" className="w-full rounded-sheet border border-line bg-white" /><figcaption className="mt-2 text-sm text-muted">The 500 m around the station. North is up, and the circle is 1 km across.</figcaption></figure></div>
      <div className="mt-6 grid gap-x-12 md:grid-cols-2"><section><H2>Built form and ground</H2><dl><Row k="Buildings" v={nf(s.buildings)} /><Row k="Ground covered by buildings" v={pc(s.covered)} /><Row k="Typical height" v={`${s.height} m`} /><Row k="Buildings above 15 m" v={nf(s.tall)} /><Row k="Estimated floor area over land" v={s.far.toFixed(2)} /><Row k="Ground level" v={`${s.level} m above sea level`} /><Row k="Trees detected" v={nf(s.trees)} /><Row k="Clearly green ground" v={pc(s.green)} /><Row k="Ground heat, clear mornings" v={`${s.heat} °C`} /></dl></section>
        <section><H2>Mapped places</H2><dl><Row k="BMTC bus stops" v={nf(s.bus)} /><Row k="Schools, colleges and libraries" v={nf(P.education)} /><Row k="Hospitals, clinics and pharmacies" v={nf(P.health)} /><Row k="Places to eat and drink" v={nf(P.food)} /><Row k="Shops" v={nf(P.shops)} /><Row k="Banks and ATMs" v={nf(P.banks)} /><Row k="Parks" v={nf(P.parks)} /></dl>{s.busNames.length > 0 && <Text>Bus stops include {s.busNames.slice(0, 4).join(", ")}.</Text>}</section></div>
      {s.near.length > 0 && <><H2>Nearest stations</H2><ul className="flex flex-wrap gap-2">{s.near.map((x) => <li key={x.slug}><Link href={`/metro/${x.slug}`} className="btn-line">{x.name}<span className="num font-normal text-muted">{x.m < 1000 ? `${x.m} m` : `${(x.m / 1000).toFixed(1)} km`}</span></Link></li>)}</ul></>}
      <H2>How to read this</H2><div className="max-w-3xl"><Text>Heights are mostly satellite estimates from 2023, typically within 3 m and about 11 m for towers. Small shops are often missing from the map. Distances are in a straight line. Data built {built}. © OpenStreetMap contributors, Overture Maps, Google, Meta and WRI, USGS, Copernicus, BMTC.</Text></div></Frame>
  );
}
