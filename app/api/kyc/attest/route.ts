import { NextResponse } from "next/server";
import { getSessionUid } from "@/lib/session";
import { attestKyc } from "@/lib/db";

/**
 * POST /api/kyc/attest — KYC gate fallback (Phase 0 spike 2).
 * Pi's /me exposes no KYC status, so the Pioneer attests here that they
 * completed KYC inside the Pi app. Stored as kyc_source = 'self_attestation'.
 */
export async function POST() {
  const uid = await getSessionUid();
  if (!uid) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const user = await attestKyc(uid);
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    user: {
      uid: user.piUid,
      username: user.username,
      kycStatus: user.kycStatus,
      kycSource: user.kycSource,
      kycVerifiedAt: user.kycVerifiedAt,
      xp: user.xp,
      totalEarnedPi: user.totalEarnedPi,
      tasksCompleted: user.tasksCompleted,
    },
  });
}
