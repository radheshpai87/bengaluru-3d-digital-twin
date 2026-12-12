import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import Telemetry from "@/components/Telemetry";
import { LanguageStart } from "@/components/ui/Language";
import { LANG_KEY, LANGS } from "@/lib/langs";
import { SHOT_SCRIPT } from "@/components/site/Shot";
import { ABOUT, base, pageMeta, SOCIAL, TITLE } from "@/lib/site-info";
import { THEME_SCRIPT, TRANSLATE_GUARD } from "@/lib/theme-script";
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
  const l = (await cookies()).get(LANG_KEY)?.value, lang = l && l !== "en" && l in LANGS ? l : null;
  return (
    // In another language the page stays hidden for the moment until its text is swapped, so English never flashes. If that ever fails, it shows anyway after 3 seconds.
    <html lang={lang ?? "en"} data-lang={lang ?? undefined} className={lang ? "i18n-wait" : undefined} suppressHydrationWarning>
      <head><script nonce={(await headers()).get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `${THEME_SCRIPT};${TRANSLATE_GUARD};${SHOT_SCRIPT}${lang ? `;setTimeout(function(){document.documentElement.classList.remove("i18n-wait")},3000)` : ""}` }} />{lang && <link rel="preload" href={`/i18n/${lang}.json?v=${process.env.I18N ?? "0"}`} as="fetch" crossOrigin="anonymous" />}<noscript><style>{".shot{opacity:1!important}"}</style></noscript></head>
      <body><Telemetry /><LanguageStart />{children}</body>
    </html>
  );
}
