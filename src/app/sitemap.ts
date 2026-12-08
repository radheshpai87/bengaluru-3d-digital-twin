import type { MetadataRoute } from "next";
import { metro } from "@/lib/server/metro";
import { base } from "@/lib/site-info";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> { const b = base(), { stations, built } = await metro(), at = built || undefined; return [...["/", "/setback-calculator", "/metro", "/about", "/privacy", "/terms"].map((p) => ({ url: b + p, ...(p === "/metro" && at ? { lastModified: at } : {}) })), ...stations.map((s) => ({ url: `${b}/metro/${s.slug}`, lastModified: at, images: [`${b}/metro/plan/${s.slug}.jpg`] }))]; }
