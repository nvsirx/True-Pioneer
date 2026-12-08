import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

// Presence check only: gated pages require a session cookie.
// Validity (signature, expiry, KYC status) is enforced server-side
// in the API routes and page data calls — never trust this check alone.
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(SESSION_COOKIE);
  if (!hasSession) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/verify", "/tasks/:path*", "/profile/:path*"],
};
