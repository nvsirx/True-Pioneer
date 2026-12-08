import { NextResponse } from "next/server";
import { verifyPiAccessToken } from "@/lib/pi";
import { upsertUserFromPi, type DbUser } from "@/lib/db";
import { setSessionCookie } from "@/lib/session";
import { recoverIncompletePayments } from "@/lib/pi-payments";

function publicUser(user: DbUser) {
  return {
    uid: user.piUid,
    username: user.username,
    kycStatus: user.kycStatus,
    kycSource: user.kycSource,
    kycVerifiedAt: user.kycVerifiedAt,
    xp: user.xp,
    totalEarnedPi: user.totalEarnedPi,
    tasksCompleted: user.tasksCompleted,
  };
}

/**
 * POST /api/pi/verify  { accessToken }
 * Verifies the token with Pi's GET /me, creates/finds the user,
 * and starts a signed session cookie.
 */
export async function POST(request: Request) {
  let accessToken: unknown;
  try {
    ({ accessToken } = await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof accessToken !== "string" || accessToken.length === 0) {
    return NextResponse.json({ error: "accessToken is required" }, { status: 400 });
  }

  const piUser = await verifyPiAccessToken(accessToken);
  if (!piUser) {
    return NextResponse.json(
      { error: "Pi could not verify this access token" },
      { status: 401 }
    );
  }

  const user = await upsertUserFromPi(piUser.uid, piUser.username);
  await setSessionCookie(user.piUid);

  // Phase 4: incomplete A2U payment recovery (Pi docs) — unfinished server
  // payments must be completed or cancelled or they block new payouts.
  // Best-effort by design: it never throws and never blocks sign-in.
  const recovery = await recoverIncompletePayments();
  if (recovery.checked > 0) {
    console.info(
      `[pi-payments] incomplete recovery at sign-in: checked ${recovery.checked}, completed ${recovery.completed}, cancelled ${recovery.cancelled}`
    );
  }

  return NextResponse.json({ user: publicUser(user) });
}
