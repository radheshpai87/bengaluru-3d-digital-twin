import { NextRequest, NextResponse } from "next/server";
import { signJwtToken, JwtUserPayload } from "@/utils/auth-jwt";

// Pre-seeded demo user directory
const DEMO_USERS: Record<string, JwtUserPayload> = {
  "architect@naksha.ai": {
    id: "user-architect-1",
    name: "Arun Sharma",
    email: "architect@naksha.ai",
    role: "Architect",
    organization: "Studio Naksha Bengaluru"
  },
  "developer@bengaluru.in": {
    id: "user-developer-2",
    name: "Priya Nair",
    email: "developer@bengaluru.in",
    role: "Developer",
    organization: "Prestige Urban Dynamics"
  },
  "planner@bbmp.gov.in": {
    id: "user-planner-3",
    name: "Suresh Kumar",
    email: "planner@bbmp.gov.in",
    role: "Urban Planner",
    organization: "BBMP Town Planning Cell"
  }
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ success: false, error: "Email and password are required" }, { status: 400 });
    }

    if (password.length < 4) {
      return NextResponse.json({ success: false, error: "Password must be at least 4 characters" }, { status: 400 });
    }

    const emailNorm = email.trim().toLowerCase();
    const matchedUser = DEMO_USERS[emailNorm];

    const user: JwtUserPayload = matchedUser || {
      id: "usr_" + Math.random().toString(36).substring(2, 9),
      name: emailNorm.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()),
      email: emailNorm,
      role: "Architect",
      organization: "Bengaluru Urban Practice"
    };

    const token = await signJwtToken(user);

    const res = NextResponse.json({
      success: true,
      token,
      user
    });

    // Set secure HTTP-only cookie
    res.cookies.set("naksha_jwt", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7 // 7 days
    });

    return res;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || "Login failed" }, { status: 500 });
  }
}
