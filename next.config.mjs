/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Keep production verification from overwriting a running development server.
  distDir: process.env.NAKSHA_PREVIEW_BUILD === "1" ? ".next-preview" : ".next",
};

export default nextConfig;
