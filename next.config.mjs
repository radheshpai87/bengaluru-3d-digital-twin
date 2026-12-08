import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

/** Changes whenever a picture on the home page changes, so browsers that kept the old one ask for the new one. */
const shots = createHash("sha256"); for (const f of readdirSync("public/shots", { recursive: true }).sort()) if (f.endsWith(".webp")) shots.update(f).update(readFileSync(`public/shots/${f}`));

/** @type {import('next').NextConfig} */
export default {
  output: "standalone",
  env: { SHOTS: shots.digest("hex").slice(0, 8) },
  distDir: process.env.NAKSHA_PREVIEW_BUILD === "1" ? ".next-preview" : ".next",
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Served as static files and mounted at run time, so keep them out of the server bundle.
  outputFileTracingExcludes: { "*": ["./data/tiles/**/*", "./data/raw/**/*", "./.data/**/*"] },
  // The pictures are already sized WebP, so the image optimiser (and its attack surface) stays off.
  images: { unoptimized: true },
  async headers() {
    return [
      { source: "/(.*)", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" }, { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ...((process.env.APP_URL ?? "").startsWith("https://") ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []) ] },
      { source: "/shots/:f*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      { source: "/:f(og.jpg|favicon.ico|icon.svg|icon-192.png|icon-512.png|apple-icon.png)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      { source: "/glyphs/:f*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async redirects() { return ["/map", "/twin"].map((source) => ({ source, destination: "/studio", permanent: false })); },
};
