import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

/** A short fingerprint for each picture on the home page. A changed picture gets a new address; all the others stay in people's browsers. */
const shots = {}; for (const f of readdirSync("public/shots", { recursive: true }).sort()) if (f.endsWith(".webp")) { const k = f.replace(/(-sm|-md)?\.webp$/, ""); (shots[k] ??= createHash("sha256")).update(readFileSync(`public/shots/${f}`)); }
const SHOTS = JSON.stringify(Object.fromEntries(Object.entries(shots).map(([k, h]) => [k, h.digest("hex").slice(0, 6)]))), MAPLIBRE = JSON.parse(readFileSync("node_modules/maplibre-gl/package.json", "utf8")).version;

/** Changes when either dictionary does, so browsers fetch the new one and keep it otherwise. */
const I18N = createHash("sha256").update(["kn", "ml"].map((l) => { try { return readFileSync(`public/i18n/${l}.json`, "utf8"); } catch { return ""; } }).join("")).digest("hex").slice(0, 8);

/** @type {import('next').NextConfig} */
export default {
  output: "standalone",
  env: { SHOTS, MAPLIBRE, I18N },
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
      { source: "/shots/:f*", has: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/i18n/:f*", has: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/maplibre-gl-worker.mjs", has: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/:f(og.jpg|favicon.ico|icon.svg|icon-192.png|icon-512.png|apple-icon.png)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      { source: "/glyphs/:f*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async redirects() { return ["/map", "/twin"].map((source) => ({ source, destination: "/studio", permanent: false })); },
};
