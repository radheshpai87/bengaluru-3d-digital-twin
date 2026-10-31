import { NextResponse } from "next/server";
import { getDbHealth, initializeDatabaseSchema } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await initializeDatabaseSchema();
    const health = await getDbHealth();
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...health
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: (error as Error).message || "Failed to inspect database health"
      },
      { status: 500 }
    );
  }
}
