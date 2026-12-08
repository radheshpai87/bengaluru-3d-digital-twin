import type { MetadataRoute } from "next";
import { ABOUT, NAME } from "@/lib/site-info";

export default function manifest(): MetadataRoute.Manifest { return { name: `${NAME}: 3D map of Bengaluru`, short_name: NAME, description: ABOUT, start_url: "/studio", display: "standalone", background_color: "#eef2ec", theme_color: "#eef2ec", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }] }; }
