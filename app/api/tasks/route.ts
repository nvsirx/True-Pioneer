import { NextResponse } from "next/server";
import { getSessionUid } from "@/lib/session";
import { getUser, prisma } from "@/lib/db";
import { getLevel, getNextLevel, getLevelProgress } from "@/lib/levels";

/**
 * GET /api/tasks — the task feed for the logged-in user.
 * Server-side gates: session required (401), KYC verified required (403).
 * Each task is marked locked / completed against the user's real state.
 */
export async function GET() {
  const uid = await getSessionUid();
  if (!uid) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const user = await getUser(uid);
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 401 });
  }

  if (user.kycStatus !== "verified") {
    return NextResponse.json(
      { error: "KYC verification required", code: "KYC_REQUIRED" },
      { status: 403 }
    );
  }

  const [tasks, approvedSubmissions] = await Promise.all([
    prisma.task.findMany({
      where: { status: "active" },
      orderBy: [{ minXp: "asc" }, { xpReward: "asc" }],
    }),
    prisma.submission.findMany({
      where: { userPiUid: uid, status: "approved" },
      select: { taskId: true },
    }),
  ]);
  const completedTaskIds = new Set(approvedSubmissions.map((s) => s.taskId));

  const level = getLevel(user.xp);
  const nextLevel = getNextLevel(user.xp);

  return NextResponse.json({
    user: {
      username: user.username,
      xp: user.xp,
      level: level.name,
      nextLevel: nextLevel
        ? { name: nextLevel.name, xpNeeded: nextLevel.minXp - user.xp }
        : null,
      levelProgress: getLevelProgress(user.xp),
      totalEarnedPi: user.totalEarnedPi,
      tasksCompleted: user.tasksCompleted,
    },
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      type: task.type,
      instructions: task.instructions,
      rewardPi: task.rewardPi,
      xpReward: task.xpReward,
      minXp: task.minXp,
      locked: user.xp < task.minXp,
      xpNeeded: Math.max(0, task.minXp - user.xp),
      completedByMe: completedTaskIds.has(task.id),
    })),
  });
}
