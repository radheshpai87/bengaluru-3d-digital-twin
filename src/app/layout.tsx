import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NagaraChitra 3D — Bengaluru Digital Twin & Spatial Platform",
  description: "Real-time 2D and 3D architectural digital twin of Bengaluru with parcel due diligence, 15-minute neighborhood intelligence, and solar climate analytics",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#121214] text-[#e4e4e7]">
        {children}
      </body>
    </html>
  );
}
