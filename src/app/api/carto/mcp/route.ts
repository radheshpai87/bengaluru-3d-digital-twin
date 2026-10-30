import { NextRequest, NextResponse } from "next/server";
import { testCartoMCPConnection, executeCartoMCPTool } from "@/utils/carto-mcp";

export async function GET(req: NextRequest) {
  const token = req.headers.get("x-carto-token") || process.env.CARTO_API_ACCESS_TOKEN || "";
  const status = await testCartoMCPConnection(token);
  return NextResponse.json(status);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const token = req.headers.get("x-carto-token") || process.env.CARTO_API_ACCESS_TOKEN || body.token || "";

    if (!token) {
      return NextResponse.json({
        success: false,
        error: "CARTO API Access Token is required. Pass in x-carto-token header or body."
      }, { status: 401 });
    }

    if (body.action === "tools/list") {
      const status = await testCartoMCPConnection(token);
      return NextResponse.json(status);
    }

    if (body.action === "tools/call") {
      const { toolName, parameters } = body;
      if (!toolName) {
        return NextResponse.json({ success: false, error: "toolName is required" }, { status: 400 });
      }
      const execRes = await executeCartoMCPTool(token, toolName, parameters || {});
      return NextResponse.json(execRes);
    }

    // Default: Check connection
    const status = await testCartoMCPConnection(token);
    return NextResponse.json(status);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
