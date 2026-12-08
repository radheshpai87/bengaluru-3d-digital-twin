import type { Metadata } from "next";
import Link from "next/link";
import { Frame, H2, List, Text } from "@/components/site/Frame";
import { SOURCES } from "@/lib/geo/rules";
import { base, crumbs, ld, pageMeta } from "@/lib/site-info";
import Calculator from "./Calculator";

const D = "Work out front, rear and side setbacks for a Bengaluru plot under the January 2026 rules, with the height limit and the room left to build.";
export const metadata: Metadata = pageMeta("/setback-calculator", "Bengaluru setback calculator, 2026 rules", D);
const ROWS = [["Up to 60 m²", "0.75 m", "None", "0.60 m, one side"], ["60 to 150 m²", "0.90 m", "0.70 m", "0.70 m, one side"], ["150 to 250 m²", "1.00 m", "0.80 m", "0.80 m, both sides"], ["250 to 4,000 m²", "12% of depth", "8% of depth", "8% of width, both sides"], ["Above 4,000 m²", "5 m", "5 m", "5 m, both sides"]];
export default function Page() {
  return (
    <Frame trail={[["Home", "/"]]} wide><script type="application/ld+json" dangerouslySetInnerHTML={ld({ "@graph": [crumbs([["Home", "/"], ["Setback calculator", "/setback-calculator"]]), { "@type": "WebApplication", name: "Bengaluru setback calculator", url: `${base()}/setback-calculator`, description: D, applicationCategory: "UtilitiesApplication", operatingSystem: "Any", isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "INR" } }] })} />
      <h1 className="max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl">Bengaluru setback calculator</h1><div className="max-w-2xl"><Text>Enter your plot and see how much open space the January 2026 rules ask for on each side, and what is left to build on.</Text></div><Calculator />
      <div className="max-w-3xl"><H2>The setbacks, by plot size</H2><div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><thead><tr className="border-b border-ink text-xs text-muted">{["Plot", "Front", "Rear", "Sides"].map((h) => <th key={h} scope="col" className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead><tbody>{ROWS.map((r) => <tr key={r[0]} className="border-b border-line/70"><th scope="row" className="py-2.5 pr-4 font-semibold">{r[0]}</th>{r.slice(1).map((c, i) => <td key={i} className="pr-4">{c}</td>)}</tr>)}</tbody></table></div>
        <H2>Height and parking</H2><List items={["Plots up to 250 m²: at most 12 m, not counting an open parking floor below.", "Roads narrower than 9 m: at most 15 m, counting the parking floor.", "Buildings from 15 to 21 m must also meet the National Building Code’s fire rules.", "Driveways need at least 3 m, and setbacks must stay unpaved so rain can soak in."]} />
        <H2>Before you rely on it</H2><Text>These figures come from a published summary of the rule, not the gazette itself: <a className="link" href={SOURCES.setbacks.url}>{SOURCES.setbacks.title}</a>. They do not cover floor area ratio, ground coverage, zoning, or land near lakes, drains, railways and the metro. Confirm them with your architect and the sanctioning authority.</Text><Text>The map in Naksha 3D checks a plot against the buildings, roads, lakes and drains around it. <Link className="link" href="/studio">Open the map</Link>.</Text></div></Frame>
  );
}
