import { NextRequest, NextResponse } from "next/server";
import { signJwtToken, JwtUserPayload } from "@/utils/auth-jwt";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, password, role, organization } = body;

    if (!email || !password) {
      return NextResponse.json({ success: false, error: "Email and password are required" }, { status: 400 });
    }

    if (password.length < 4) {
      return NextResponse.json({ success: false, error: "Password must be at least 4 characters" }, { status: 400 });
    }

    const emailNorm = email.trim().toLowerCase();
    const user: JwtUserPayload = {
      id: "usr_" + Math.random().toString(36).substring(2, 9),
      name: name?.trim() || emailNorm.split("@")[0],
      email: emailNorm,
      role: role || "Architect",
      organization: organization?.trim() || "Bengaluru Spatial Lab"
    };

    const token = await signJwtToken(user);

    const res = NextResponse.json({
      success: true,
      token,
      user
    });

    res.cookies.set("naksha_jwt", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7
    });

    return res;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Signup failed" }, { status: 500 });
  }
}
