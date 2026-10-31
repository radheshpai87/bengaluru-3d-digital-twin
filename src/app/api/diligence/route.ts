import { NextRequest, NextResponse } from "next/server";
import { dbGetDueDiligenceRecords, dbInsertDueDiligence, DueDiligenceRecord } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const records = await dbGetDueDiligenceRecords();
    return NextResponse.json({
      success: true,
      count: records.length,
      records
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
        { success: false, error: "Missing required parameters: title, lat, lon" },
        { status: 400 }
      );
    }

    const newRecord: DueDiligenceRecord = {
      id: body.id || `dd-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      parcel_id: body.parcel_id || undefined,
      title: body.title,
      lat: Number(body.lat),
      lon: Number(body.lon),
      road_width_m: Number(body.road_width_m || 12.0),
      plot_depth_m: Number(body.plot_depth_m || 30.0),
      permissible_far: Number(body.permissible_far || 2.0),
      total_gfa_sqft: Number(body.total_gfa_sqft || 4800),
      lake_buffer_violation: Boolean(body.lake_buffer_violation),
      drain_buffer_violation: Boolean(body.drain_buffer_violation),
      verdict: body.verdict || (body.lake_buffer_violation ? "NON_COMPLIANT" : "COMPLIANT"),
      report_json: body.report_json || {}
    };

    const saved = await dbInsertDueDiligence(newRecord);
    return NextResponse.json({
      success: true,
      message: "Due diligence audit record successfully persisted to PostgreSQL database",
      record: saved
    }, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
