import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import path from "node:path";
import Landing, { type Meta } from "@/components/landing/Landing";
import { ABOUT, base, ld, NAME, pageMeta, REPO, SOCIAL, TITLE } from "@/lib/site-info";
import { currentUser } from "@/lib/server/auth";
import { TILES } from "@/lib/server/files";

export const metadata: Metadata = pageMeta("/", TITLE, ABOUT, { absolute: true, social: SOCIAL });
const app = () => ld({ "@graph": [{ "@type": "WebSite", "@id": `${base()}/#site`, name: NAME, alternateName: ["Naksha", "Naksha Bengaluru"], url: base(), inLanguage: "en-IN", publisher: { "@id": `${base()}/#org` } }, { "@type": "Organization", "@id": `${base()}/#org`, name: NAME, url: base(), logo: `${base()}/icon-512.png`, sameAs: [REPO] }, { "@type": "WebApplication", name: `${NAME}: 3D map of Bengaluru`, url: `${base()}/`, description: ABOUT, applicationCategory: "DesignApplication", operatingSystem: "Any", browserRequirements: "Needs WebGL 2", isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "INR" }, image: `${base()}/og.jpg`, publisher: { "@id": `${base()}/#org` }, featureList: ["3D buildings, streets, trees and metro for Bengaluru", "Exploded view with 29 layers", "Sun path and shadows", "Waterlogging map", "Plot checks, setbacks, parking and fifteen kinds of building", "Rush-hour traffic simulation", "CAD, SVG, GLB, OBJ, STL and GeoJSON export"] }] });

/** Counts come from the data build, so the page never claims more than the map holds. */
const meta = () => readFile(path.join(TILES, "meta.json"), "utf8").then((t) => JSON.parse(t) as Meta).catch(() => null);
export default async function Page() { const [m, u] = await Promise.all([meta(), currentUser().catch(() => null)]); return <><script type="application/ld+json" dangerouslySetInnerHTML={app()} /><Landing meta={m} signedIn={!!u} /></>; }
