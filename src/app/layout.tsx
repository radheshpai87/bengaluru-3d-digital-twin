import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Telemetry from "@/components/Telemetry";
import { THEME_SCRIPT } from "@/components/ui/theme";
import { ABOUT, base, pageMeta, SOCIAL, TITLE } from "@/lib/site-info";
import "./globals.css";

const { openGraph, twitter } = pageMeta("/", TITLE, ABOUT, { social: SOCIAL });
export const metadata: Metadata = {
  metadataBase: new URL(base()),
  title: { default: TITLE, template: "%s · Naksha 3D" },
  description: ABOUT,
  applicationName: "Naksha 3D",
  icons: { icon: [{ url: "/favicon.ico", sizes: "32x32" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-icon.png" },
  // JPEG at 1200 x 630: the one size and format every chat app and social site previews. scripts/shots.mjs og redraws it.
  openGraph, twitter,
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#eef2ec" }, { media: "(prefers-color-scheme: dark)", color: "#0a120f" }] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script nonce={(await headers()).get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body><Telemetry />{children}</body>
    </html>
  );
}
