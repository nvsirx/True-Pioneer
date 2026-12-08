import { NextResponse } from "next/server";
import { getSessionUid } from "@/lib/session";
import { getUser, prisma } from "@/lib/db";

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

/**
 * GET /api/tasks/[id] — task detail for the work screen.
 * Gates: session (401), KYC (403), level lock (403).
 * The gold answer is NEVER sent to the client.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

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

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task || task.status !== "active") {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  if (user.xp < task.minXp) {
    return NextResponse.json(
      {
        error: "Task is locked for your level",
        code: "TASK_LOCKED",
        xpNeeded: task.minXp - user.xp,
      },
      { status: 403 }
    );
  }

  const approved = await prisma.submission.findFirst({
    where: { userPiUid: uid, taskId: id, status: "approved" },
    select: { id: true },
  });

  return NextResponse.json({
    task: {
      id: task.id,
      title: task.title,
      type: task.type,
      instructions: task.instructions,
      payload: parseJson(task.payload),
      rewardPi: task.rewardPi,
      xpReward: task.xpReward,
      minXp: task.minXp,
    },
    userXp: user.xp,
    completedByMe: Boolean(approved),
  });
}
