import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, SESSION_COOKIE } from "@/lib/session-token";
import { sameOrigin } from "@/lib/rate-limit";

const PUBLIC_EXACT = new Set([
  "/api/health",
  "/api/openapi",
  "/api/auth/otp",
  "/api/auth/otp-confirm",
  "/api/auth/otp-login",
  "/api/auth/register",
  "/api/auth/demo-login",
  "/api/auth/demo-gate",
  "/api/auth/logout",
]);

function isPublicApi(pathname: string): boolean {
  if (PUBLIC_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/api/verify/")) return true;
  if (pathname.startsWith("/api/mock/bnl/")) return true;
  return false;
}

/**
 * Backstop for route handlers. Role checks stay in apiUser(); this only rejects
 * anonymous calls to API routes that are not on the public list.
 * Next.js 16 runs this file as proxy (the old middleware convention).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (request.method !== "GET" && request.method !== "HEAD" && pathname.startsWith("/api/")) {
    if (!sameOrigin(request.headers.get("origin"), request.headers.get("host"))) {
      return NextResponse.json({ error: "This request came from another site." }, { status: 403 });
    }
  }
  if (pathname === "/api/cron/outbox") return NextResponse.next();
  if (isPublicApi(pathname)) return NextResponse.next();
  const session = readSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
