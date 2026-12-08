import type { MetadataRoute } from "next";
import { base } from "@/lib/site-info";

export const dynamic = "force-dynamic";
/** Sign-in pages are left crawlable on purpose: search engines must read their "noindex" to obey it. */
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/tiles/"] }, sitemap: `${base()}/sitemap.xml` }; }
