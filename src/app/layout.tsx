import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { THEME_SCRIPT } from "@/components/ui/theme";
import "./globals.css";

const title = "Naksha: Bengaluru, layer by layer", description = "The whole city in 3D. Walk its streets, pull it apart, and see what fits before you build.";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: title, template: "%s · Naksha" },
  description,
  applicationName: "Naksha",
  icons: { icon: "/icon.svg" },
  // JPEG at 1200 x 630: the one size and format every chat app and social site previews. scripts/shots.mjs og redraws it.
  openGraph: { type: "website", url: "/", siteName: "Naksha", locale: "en_IN", title, description, images: [{ url: "/og.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "A circle of Bengaluru pulled apart into a tower of map layers" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#eef2ec" }, { media: "(prefers-color-scheme: dark)", color: "#0a120f" }] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script nonce={(await headers()).get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>{children}</body>
    </html>
  );
}
