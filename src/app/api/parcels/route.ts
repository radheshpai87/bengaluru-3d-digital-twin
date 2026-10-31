import { NextRequest, NextResponse } from "next/server";
import { dbGetParcels, dbInsertParcel, ParcelRecord } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const parcels = await dbGetParcels();
    return NextResponse.json({
      success: true,
      count: parcels.length,
      parcels
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.title || body.lat === undefined || body.lon === undefined) {
      return NextResponse.json(
        { success: false, error: "Missing required parcel parameters: title, lat, lon" },
        { status: 400 }
      );
    }

    const newParcel: ParcelRecord = {
      id: body.id || `parcel-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      title: body.title,
      lat: Number(body.lat),
      lon: Number(body.lon),
      area_sqft: Number(body.area_sqft || 2400),
      road_width_m: Number(body.road_width_m || 12.0),
      permissible_far: Number(body.permissible_far || 2.0),
      zoning_classification: body.zoning_classification || "Mixed Use Commercial",
      lake_buffer_status: body.lake_buffer_status || "CLEAR (>75m Lake Buffer)",
      is_compliant: Boolean(body.is_compliant !== false),
      user_id: body.user_id || "demo_architect"
    };

    const saved = await dbInsertParcel(newParcel);
    return NextResponse.json({
      success: true,
      message: "Parcel successfully persisted to PostgreSQL database",
      parcel: saved
    }, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
