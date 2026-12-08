import { NextResponse } from "next/server";
import { getSessionUid } from "@/lib/session";
import { getUser, prisma } from "@/lib/db";

/**
 * GET /api/profile — the signed-in user's completion history:
 * every submission with its task, the XP it earned (from the XP ledger)
 * and the payout state of its Payment row.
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

  const submissions = await prisma.submission.findMany({
    where: { userPiUid: uid },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      task: { select: { title: true, type: true, rewardPi: true, xpReward: true } },
      payment: {
        select: { status: true, txid: true, piPaymentId: true, amountPi: true },
      },
    },
  });

  const xpEvents = await prisma.xpEvent.findMany({
    where: { userPiUid: uid, submissionId: { not: null } },
    select: { submissionId: true, amount: true },
  });
  const xpBySubmission = new Map(
    xpEvents.map((e) => [e.submissionId as string, e.amount])
  );

  return NextResponse.json({
    history: submissions.map((s) => ({
      id: s.id,
      taskTitle: s.task.title,
      taskType: s.task.type,
      status: s.status, // approved | rejected | pending
      rejectReason: s.rejectReason,
      xpEarned: xpBySubmission.get(s.id) ?? 0,
      rewardPi: s.task.rewardPi,
      paymentStatus: s.payment?.status ?? null, // completed | failed | created | null
      txid: s.payment?.txid ?? null,
      createdAt: s.createdAt,
    })),
  });
}
