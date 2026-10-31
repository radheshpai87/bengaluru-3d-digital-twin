import { NextRequest, NextResponse } from "next/server";
import { fetchPlanetaryLiveTelemetry } from "@/utils/planetary-computer";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const latStr = searchParams.get("lat");
  const lonStr = searchParams.get("lon");

  const lat = latStr ? parseFloat(latStr) : 12.9791;
  const lon = lonStr ? parseFloat(lonStr) : 77.5856;

  try {
    const telemetry = await fetchPlanetaryLiveTelemetry(lat, lon);
    return NextResponse.json({
      success: true,
      coordinates: { lat, lon },
      planetaryComputer: telemetry.stacSummary,
      wind: telemetry.wind,
      solar: telemetry.solar,
      terrain: telemetry.terrain
    });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: err.message || "Failed to query Planetary Computer"
    }, { status: 500 });
  }
}
