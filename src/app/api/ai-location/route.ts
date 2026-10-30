import { NextRequest, NextResponse } from "next/server";
import { toolSchemas } from "@/lib/naksha-tools";

export async function GET(req: NextRequest) {
  const parsed = toolSchemas.search_location.safeParse({ query: req.nextUrl.searchParams.get("q") });
  if (!parsed.success) return NextResponse.json({ error: "Supply a location name (2–160 characters)." }, { status: 400 });
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.search = new URLSearchParams({ q: `${parsed.data.query}, Bengaluru, India`, format: "json", limit: "5", countrycodes: "in", viewbox: "77.3,13.3,77.9,12.7", bounded: "1" }).toString();
    const response = await fetch(url, {
      headers: { "User-Agent": "Naksha3D/1.0 (Bengaluru digital twin)", "Accept-Language": "en" },
      signal: AbortSignal.timeout(7000), next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error("Location provider unavailable");
    const rows = await response.json();
    const candidates = rows.map((row: { display_name: string; lat: string; lon: string }) => ({ name: row.display_name, lat: Number(row.lat), lon: Number(row.lon) }));
    return NextResponse.json({ candidates, source: "OpenStreetMap Nominatim", note: "Place search only; these are not parcel boundaries or property listings." });
  } catch {
    return NextResponse.json({ error: "Location search is unavailable. Supply coordinates or retry later." }, { status: 502 });
  }
}
