// lib/pi-payments.ts — App-to-User (A2U) payment service (Phase 4).
// Server-only. Uses the official pi-backend SDK with the app's server
// credentials from the environment. NEVER import this from client code.
//
// Safety contract:
// - If PI_API_KEY / PI_WALLET_PRIVATE_SEED are missing, or any Pi call
//   fails, this module records a Payment row with status "failed" and the
//   reason — it never throws into the caller's flow, so a payout problem
//   can never roll back a user's XP.
// - Idempotency: one Payment row per submission (submissionId is unique)
//   and the submissionId is sent as Pi payment metadata, so a retried
//   approval can never pay twice.

import PiNetwork from "pi-backend";
import { prisma } from "@/lib/db";

let client: PiNetwork | null = null;

export function isPiPaymentsConfigured(): boolean {
  return Boolean(
    process.env.PI_API_KEY && process.env.PI_WALLET_PRIVATE_SEED
  );
}

function getClient(): PiNetwork {
  if (!client) {
    client = new PiNetwork(
      process.env.PI_API_KEY as string,
      process.env.PI_WALLET_PRIVATE_SEED as string
    );
  }
  return client;
}

export interface PaymentOutcome {
  status: "completed" | "failed";
  piPaymentId?: string;
  txid?: string;
  error?: string;
}

const NOT_CONFIGURED =
  "Pi payments not configured (PI_API_KEY / PI_WALLET_PRIVATE_SEED missing)";

export async function payForSubmission(args: {
  uid: string;
  submissionId: string;
  taskId: string;
  taskTitle: string;
  amountPi: number;
}): Promise<PaymentOutcome> {
  const { uid, submissionId, taskId, taskTitle, amountPi } = args;

  const existing = await prisma.payment.findUnique({
    where: { submissionId },
  });
  if (existing?.status === "completed") {
    return {
      status: "completed",
      piPaymentId: existing.piPaymentId ?? undefined,
      txid: existing.txid ?? undefined,
    };
  }

  if (!isPiPaymentsConfigured()) {
    await prisma.payment.upsert({
      where: { submissionId },
      create: {
        submissionId,
        userPiUid: uid,
        amountPi,
        status: "failed",
        error: NOT_CONFIGURED,
      },
      update: { status: "failed", error: NOT_CONFIGURED },
    });
    return { status: "failed", error: NOT_CONFIGURED };
  }

  const payment =
    existing ??
    (await prisma.payment.create({
      data: { submissionId, userPiUid: uid, amountPi, status: "created" },
    }));

  try {
    const pi = getClient();

    let paymentId = payment.piPaymentId ?? undefined;
    if (!paymentId) {
      paymentId = await pi.createPayment({
        amount: amountPi,
        memo: `True Pioneer reward: ${taskTitle}`,
        metadata: { submissionId, taskId, app: "true-pioneer" },
        uid,
      });
      await prisma.payment.update({
        where: { id: payment.id },
        data: { piPaymentId: paymentId },
      });
    }

    const txid = payment.txid ?? (await pi.submitPayment(paymentId));
    if (!payment.txid) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { txid },
      });
    }

    await pi.completePayment(paymentId, txid);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "completed", txid, error: null },
    });

    return { status: "completed", piPaymentId: paymentId, txid };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown Pi payment error";
    await prisma.payment
      .update({
        where: { id: payment.id },
        data: { status: "failed", error: message },
      })
      .catch(() => undefined);
    return { status: "failed", error: message };
  }
}

/**
 * Incomplete server payment recovery (Pi docs): payments that were created
 * but never completed must be finished or cancelled, or they block new
 * payments. If a transaction already exists, complete it; otherwise cancel.
 * Best-effort — never throws.
 */
export async function recoverIncompletePayments(): Promise<{
  checked: number;
  completed: number;
  cancelled: number;
}> {
  // Overall cap: the SDK's HTTP client has no default timeout, and this
  // runs at sign-in — it must finish or give up, never hang the login.
  const timeout = new Promise<null>((resolve) =>
    setTimeout(() => resolve(null), 25000)
  );
  const work = recoverIncompletePaymentsInner().catch(() => null);
  const result = await Promise.race([work, timeout]);
  return result ?? { checked: 0, completed: 0, cancelled: 0 };
}

async function recoverIncompletePaymentsInner(): Promise<{
  checked: number;
  completed: number;
  cancelled: number;
}> {
  const result = { checked: 0, completed: 0, cancelled: 0 };
  if (!isPiPaymentsConfigured()) return result;

  try {
    const pi = getClient();
    const incomplete = await pi.getIncompleteServerPayments();
    result.checked = incomplete.length;

    for (const payment of incomplete) {
      try {
        if (payment.transaction?.txid) {
          await pi.completePayment(payment.identifier, payment.transaction.txid);
          result.completed += 1;
          await prisma.payment
            .updateMany({
              where: { piPaymentId: payment.identifier },
              data: { status: "completed", txid: payment.transaction.txid },
            })
            .catch(() => undefined);
        } else {
          await pi.cancelPayment(payment.identifier);
          result.cancelled += 1;
        }
      } catch {
        // Best effort per payment; keep going with the rest.
      }
    }
  } catch {
    // Recovery must never block sign-in.
  }
  return result;
}
