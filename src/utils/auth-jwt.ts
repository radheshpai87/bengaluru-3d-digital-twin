import { SignJWT, jwtVerify } from "jose";

const JWT_SECRET = process.env.JWT_SECRET || "naksha_3d_bengaluru_spatial_jwt_secret_key_2026_super_secure";
const key = new TextEncoder().encode(JWT_SECRET);

export interface JwtUserPayload {
  id: string;
  name: string;
  email: string;
  role: "Architect" | "Urban Planner" | "Developer" | "Citizen";
  organization?: string;
}

export async function signJwtToken(payload: JwtUserPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key);
}

export async function verifyJwtToken(token: string): Promise<JwtUserPayload | null> {
  try {
    const { payload } = await jwtVerify(token, key);
    return payload as unknown as JwtUserPayload;
  } catch (err) {
    if (process.env.DEBUG_AUTH) {
      console.warn("JWT verification failed:", err);
    }
    return null;
  }
}
