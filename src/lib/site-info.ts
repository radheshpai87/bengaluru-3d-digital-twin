import type { Metadata } from "next";

/** Public facts about the site, used by pages, the sitemap and structured data. APP_URL is the address people use. */
export const NAME = "Naksha 3D", TITLE = "Naksha 3D: Bengaluru city model for architects and planners", SOCIAL = "Naksha 3D: Bengaluru, layer by layer";
export const ABOUT = "A 3D map of Bengaluru (Bangalore). Walk its streets, pull any place apart, and see what fits before you build.";
export const REPO = "https://github.com/radheshpai87/bengaluru-3d-digital-twin", ISSUES = `${REPO}/issues`;
export const base = () => new URL(process.env.APP_URL ?? "http://localhost:3000").origin;
const IMAGE = { url: "/og.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "A circle of Bengaluru pulled apart into a tower of map layers" };

/** Title, description, preferred address and link preview for one public page. */
export function pageMeta(path: string, title: string, description: string, o: { absolute?: boolean; social?: string; image?: { url: string; width: number; height: number; type: string; alt: string } } = {}): Metadata {
  const t = o.social ?? title, images = [o.image ?? IMAGE];
  return { title: o.absolute ? { absolute: title } : title, description, alternates: { canonical: path }, openGraph: { type: "website", url: path, siteName: NAME, locale: "en_IN", title: t, description, images }, twitter: { card: o.image ? "summary" : "summary_large_image", title: t, description, images } };
}
/** Structured data for search engines. "<" is escaped so no text can close the script tag. */
export const ld = (data: object) => ({ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") });
export const crumbs = (list: [name: string, path: string][]) => ({ "@type": "BreadcrumbList", itemListElement: list.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: base() + path })) });
