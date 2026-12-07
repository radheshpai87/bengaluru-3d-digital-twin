/** @type {import('next').NextConfig} */
export default {
  output: "standalone",
  distDir: process.env.NAKSHA_PREVIEW_BUILD === "1" ? ".next-preview" : ".next",
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // Served as static files and mounted at run time, so keep them out of the server bundle.
  outputFileTracingExcludes: { "*": ["./public/tiles/**/*", "./.data/**/*"] },
  // The pictures are already sized WebP, so the image optimiser (and its attack surface) stays off.
  images: { unoptimized: true },
  async headers() {
    return [
      { source: "/(.*)", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" }, { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ...((process.env.APP_URL ?? "").startsWith("https://") ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []) ] },
      // PMTiles are read in byte ranges. Rebuilt files get a new ETag, so a short cache is enough.
      { source: "/tiles/:f*", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }] },
      { source: "/glyphs/:f*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async redirects() { return ["/map", "/twin"].map((source) => ({ source, destination: "/studio", permanent: false })); },
};
