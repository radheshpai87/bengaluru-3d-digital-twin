import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bengaluru 3D Digital Twin",
  description: "Interactive 3D Map of Bengaluru with 3D buildings, terrain, lakes, and infrastructure layers",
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
