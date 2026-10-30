import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = searchParams.get("lat");
  const lon = searchParams.get("lon");

  if (!lat || !lon) {
    return NextResponse.json({ error: "Missing lat/lon parameters" }, { status: 400 });
  }

  const query = `[out:json][timeout:4];way(around:60,${parseFloat(lat).toFixed(5)},${parseFloat(lon).toFixed(5)})[highway];out tags 3;`;
  const endpoints = [
    `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`,
    `https://overpass.kumi.systems/api/interpreter?data=${encodeURIComponent(query)}`
  ];

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(endpoint, {
        headers: {
          "User-Agent": "Naksha3D/1.0 (Digital Twin Urban Platform)"
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        return NextResponse.json(data);
      }
    } catch {
      // try next
    }
  }

  // Graceful fallback to avoid blocking client
  return NextResponse.json({ elements: [] });
}
