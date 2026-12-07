import { NextResponse, type NextRequest } from "next/server";

/** A fresh script nonce per page, so injected scripts cannot run even if markup is ever injected. */
export function middleware(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID()), dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://services.arcgisonline.com",
    "font-src 'self' data:",
    "connect-src 'self' blob: data: https://services.arcgisonline.com" + (dev ? " ws:" : ""),
    "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce); headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}
export const config = { matcher: [{ source: "/((?!api|_next/static|_next/image|tiles|glyphs|shots|.*\\.(?:png|ico|svg|webp|jpg|mjs)$).*)" }] };
