import { NextRequest, NextResponse } from "next/server";
import { fetchPlanetaryComputerSummary } from "@/utils/planetary-computer";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const latStr = searchParams.get("lat");
  const lonStr = searchParams.get("lon");

  const lat = latStr ? parseFloat(latStr) : 12.9791;
  const lon = lonStr ? parseFloat(lonStr) : 77.5856;

  try {
    const summary = await fetchPlanetaryComputerSummary(lat, lon);
    return NextResponse.json({
      success: true,
      coordinates: { lat, lon },
      planetaryComputer: summary
    });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: err.message || "Failed to query Planetary Computer"
    }, { status: 500 });
  }
}
