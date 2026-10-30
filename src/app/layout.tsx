import type { Metadata } from "next";
import "./globals.css";
import AppProviders from "@/components/AppProviders";

export const metadata: Metadata = {
  title: "Naksha 3D — Bengaluru Digital Twin & Spatial Platform",
  description: "Real-time 2D and 3D architectural digital twin of Bengaluru with parcel due diligence, 15-minute neighborhood intelligence, and solar climate analytics",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#121214] text-[#e4e4e7]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
