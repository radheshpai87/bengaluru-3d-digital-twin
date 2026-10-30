import { NextRequest, NextResponse } from "next/server";
import { verifyJwtToken } from "@/utils/auth-jwt";

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    let token: string | undefined;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    } else {
      token = req.cookies.get("naksha_jwt")?.value;
    }

    if (!token) {
      return NextResponse.json({ success: false, authenticated: false, user: null }, { status: 401 });
    }

    const user = await verifyJwtToken(token);
    if (!user) {
      return NextResponse.json({ success: false, authenticated: false, error: "Invalid or expired JWT token" }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      authenticated: true,
      user,
      token
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
