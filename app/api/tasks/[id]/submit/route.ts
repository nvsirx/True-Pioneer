import { NextResponse } from "next/server";
import { getSessionUid } from "@/lib/session";
import { getUser, prisma } from "@/lib/db";
import { getLevel } from "@/lib/levels";
import { payForSubmission } from "@/lib/pi-payments";

interface SurveyPayload {
  questions?: Array<{ id: string }>;
}

function parseJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/**
 * POST /api/tasks/[id]/submit — submit work, auto-verify, award XP.
 *
 * Body shapes by task type:
 *   categorisation / moderation: { answer: string, reason?: string }
 *   survey:                      { answers: { [questionId]: string } }
 *
 * Approval (correct answer, or a fully answered survey) runs in one Prisma
 * transaction: Submission + XpEvent + User XP/tasksCompleted update.
 * The A2U Pi payout (Phase 4) runs after that transaction commits and can
 * never roll it back — a failed payout is recorded on the Payment row.
 */
export async function POST(
  request: Request,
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
      { error: "Task is locked for your level", code: "TASK_LOCKED" },
      { status: 403 }
    );
  }

  const alreadyApproved = await prisma.submission.findFirst({
    where: { userPiUid: uid, taskId: id, status: "approved" },
    select: { id: true },
  });
  if (alreadyApproved) {
    return NextResponse.json(
      { error: "You have already completed this task", code: "ALREADY_COMPLETED" },
      { status: 409 }
    );
  }

  let body: { answer?: unknown; reason?: unknown; answers?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // ---- Verify the answer ----
  let approved = false;
  let rejectReason: string | null = null;
  let storedAnswer = "";

  if (task.type === "survey") {
    const payload = parseJson<SurveyPayload>(task.payload, {});
    const questions = payload.questions ?? [];
    const answers =
      body.answers && typeof body.answers === "object"
        ? (body.answers as Record<string, unknown>)
        : {};
    const allAnswered =
      questions.length > 0 &&
      questions.every(
        (q) => typeof answers[q.id] === "string" && (answers[q.id] as string).length > 0
      );
    storedAnswer = JSON.stringify({ answers });
    if (allAnswered) {
      approved = true;
    } else {
      rejectReason = "Please answer every question before submitting.";
    }
  } else {
    const answer = typeof body.answer === "string" ? body.answer : "";
    const reason = typeof body.reason === "string" ? body.reason : undefined;
    storedAnswer = JSON.stringify(reason ? { answer, reason } : { answer });

    const gold = parseJson<{ answer?: string }>(task.goldAnswer, {});
    if (!answer) {
      rejectReason = "Please choose an answer before submitting.";
    } else if (gold.answer && answer === gold.answer) {
      approved = true;
    } else {
      rejectReason =
        task.type === "moderation"
          ? "That moderation call wasn't right for this content. Check the message again and retry."
          : "That label wasn't correct. Look carefully and try again.";
    }
  }

  const now = new Date();

  if (!approved) {
    await prisma.submission.create({
      data: {
        userPiUid: uid,
        taskId: id,
        answer: storedAnswer,
        status: "rejected",
        rejectReason,
        reviewedAt: now,
      },
    });
    return NextResponse.json({ status: "rejected", reason: rejectReason });
  }

  // ---- Approved: submission + XP event + user totals, one transaction ----
  const result = await prisma.$transaction(async (tx) => {
    const freshUser = await tx.user.findUnique({ where: { piUid: uid } });
    if (!freshUser) throw new Error("User disappeared during submit");

    const newXp = freshUser.xp + task.xpReward;

    const submission = await tx.submission.create({
      data: {
        userPiUid: uid,
        taskId: id,
        answer: storedAnswer,
        status: "approved",
        reviewedAt: now,
      },
    });

    await tx.xpEvent.create({
      data: {
        userPiUid: uid,
        submissionId: submission.id,
        amount: task.xpReward,
        balanceAfter: newXp,
      },
    });

    const updated = await tx.user.update({
      where: { piUid: uid },
      data: { xp: newXp, tasksCompleted: { increment: 1 } },
    });

    return {
      submissionId: submission.id,
      oldXp: freshUser.xp,
      newXp,
      tasksCompleted: updated.tasksCompleted,
    };
  });

  const oldLevel = getLevel(result.oldXp);
  const newLevel = getLevel(result.newXp);

  // ---- Phase 4: A2U Pi payout ----
  // Runs AFTER the XP transaction commits. The payment service never
  // throws: on missing env or any Pi failure it records a "failed"
  // Payment row and returns that status, so the approval (and XP)
  // always stands. Only a completed payout counts toward totalEarnedPi.
  const payment = await payForSubmission({
    uid,
    submissionId: result.submissionId,
    taskId: task.id,
    taskTitle: task.title,
    amountPi: task.rewardPi,
  });

  if (payment.status === "completed") {
    await prisma.user.update({
      where: { piUid: uid },
      data: { totalEarnedPi: { increment: task.rewardPi } },
    });
  }

  return NextResponse.json({
    status: "approved",
    xpAwarded: task.xpReward,
    oldXp: result.oldXp,
    newXp: result.newXp,
    level: newLevel.name,
    leveledUp: newLevel.name !== oldLevel.name,
    tasksCompleted: result.tasksCompleted,
    rewardPi: task.rewardPi,
    paymentStatus: payment.status, // "completed" | "failed"
    txid: payment.txid ?? null,
  });
}
