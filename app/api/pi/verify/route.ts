import { NextResponse, after } from "next/server";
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
 *
 * Every step is checkpoint-logged ([pi-verify]) so Vercel function logs
 * show exactly where a stalled sign-in stopped. Failures return a
 * step-tagged JSON error — never an unhandled exception the client
 * waits on forever.
 */
export async function POST(request: Request) {
  console.log("[pi-verify] step 0: request received");

  let accessToken: unknown;
  try {
    ({ accessToken } = await request.json());
  } catch {
    console.error("[pi-verify] failed at body parse");
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof accessToken !== "string" || accessToken.length === 0) {
    return NextResponse.json({ error: "accessToken is required" }, { status: 400 });
  }

  // Step 1: verify the token with Pi (8s hard timeout inside lib/pi.ts).
  console.log("[pi-verify] step 1: verifying access token with Pi /me");
  const piUser = await verifyPiAccessToken(accessToken);
  if (!piUser) {
    console.error("[pi-verify] failed at step 1: Pi rejected the token");
    return NextResponse.json(
      { error: "Pi could not verify this access token", step: "pi_verify" },
      { status: 401 }
    );
  }
  console.log(`[pi-verify] step 1 ok: uid ${piUser.uid}`);

  // Step 2: persist the user and start the session.
  let user: DbUser;
  try {
    console.log("[pi-verify] step 2: upserting user + setting session");
    user = await upsertUserFromPi(piUser.uid, piUser.username);
    await setSessionCookie(user.piUid);
  } catch (err) {
    console.error("[pi-verify] failed at step 2 (db/session):", err);
    return NextResponse.json(
      { error: "Could not create your session", step: "db_session" },
      { status: 500 }
    );
  }
  console.log("[pi-verify] step 2 ok: session started");

  // Step 3 (NON-BLOCKING): incomplete A2U payment recovery (Pi docs) —
  // unfinished server payments must be completed or cancelled or they
  // block new payouts. This previously ran inline before the response
  // and could stall sign-in on slow Pi API calls; it now runs after the
  // response is sent, with its own 25s cap inside the service.
  after(async () => {
    const recovery = await recoverIncompletePayments();
    if (recovery.checked > 0) {
      console.info(
        `[pi-payments] incomplete recovery at sign-in: checked ${recovery.checked}, completed ${recovery.completed}, cancelled ${recovery.cancelled}`
      );
    }
  });

  return NextResponse.json({ user: publicUser(user) });
}
