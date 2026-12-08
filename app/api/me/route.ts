import { NextResponse } from "next/server";
import { getSessionUid } from "@/lib/session";
import { getUser } from "@/lib/db";
import { getLevel, getNextLevel, getLevelProgress } from "@/lib/levels";

/** GET /api/me — current session user, or 401. */
export async function GET() {
  const uid = await getSessionUid();
  if (!uid) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const user = await getUser(uid);
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      uid: user.piUid,
      username: user.username,
      kycStatus: user.kycStatus,
      kycSource: user.kycSource,
      kycVerifiedAt: user.kycVerifiedAt,
      xp: user.xp,
      level: getLevel(user.xp).name,
      nextLevel: (() => {
        const next = getNextLevel(user.xp);
        return next
          ? { name: next.name, xpNeeded: next.minXp - user.xp }
          : null;
      })(),
      levelProgress: getLevelProgress(user.xp),
      totalEarnedPi: user.totalEarnedPi,
      tasksCompleted: user.tasksCompleted,
    },
  });
}
