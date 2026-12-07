import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { THEME_SCRIPT } from "@/components/ui/theme";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "Naksha: Bengaluru in 3D", template: "%s · Naksha" },
  description: "Every building, street, lake and tree in Bengaluru as one 3D model. Walk through it, see its shadows, check where water collects and test a plot before you build.",
  icons: { icon: "/icon.svg" },
  openGraph: { images: ["/shots/city-light.webp"] },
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
