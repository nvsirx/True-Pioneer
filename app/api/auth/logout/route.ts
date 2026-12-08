import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/session";

/** POST /api/auth/logout — end the session. */
export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
