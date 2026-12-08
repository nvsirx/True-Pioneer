// lib/db-init.ts — deployment database bootstrap.
//
// Vercel's filesystem is ephemeral except /tmp, so the production SQLite
// database lives at file:/tmp/... (set via DATABASE_URL). On a cold start
// that file does not exist yet: this module creates the tables and seeds
// the 9 tasks. It only runs when ENABLE_DB_AUTOINIT=true (set on Vercel;
// local development uses `prisma db push` + scripts/seed.mjs instead).
// Idempotent: CREATE TABLE IF NOT EXISTS + seed only when empty.

import { prisma } from "./db";
import { SEED_TASKS } from "./seed-data";

const DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS "User" (
    "piUid" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "kycStatus" TEXT NOT NULL DEFAULT 'unverified',
    "kycSource" TEXT,
    "kycVerifiedAt" DATETIME,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "totalEarnedPi" REAL NOT NULL DEFAULT 0,
    "tasksCompleted" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "payload" TEXT NOT NULL,
    "goldAnswer" TEXT,
    "rewardPi" REAL NOT NULL,
    "xpReward" INTEGER NOT NULL,
    "minXp" INTEGER NOT NULL DEFAULT 0,
    "slots" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "Submission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userPiUid" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "rejectReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" DATETIME
  )`,
  `CREATE TABLE IF NOT EXISTS "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "submissionId" TEXT NOT NULL UNIQUE,
    "userPiUid" TEXT NOT NULL,
    "piPaymentId" TEXT UNIQUE,
    "amountPi" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'created',
    "txid" TEXT,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "XpEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userPiUid" TEXT NOT NULL,
    "submissionId" TEXT,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
];

let initPromise: Promise<void> | null = null;

export function ensureDb(): Promise<void> {
  if (process.env.ENABLE_DB_AUTOINIT !== "true") {
    return Promise.resolve();
  }
  if (!initPromise) {
    initPromise = (async () => {
      for (const statement of DDL) {
        await prisma.$executeRawUnsafe(statement);
      }
      const count = await prisma.task.count();
      if (count === 0) {
        for (const task of SEED_TASKS) {
          await prisma.task.create({
            data: {
              id: task.id,
              title: task.title,
              type: task.type,
              instructions: task.instructions,
              payload: JSON.stringify(task.payload),
              goldAnswer: task.goldAnswer
                ? JSON.stringify(task.goldAnswer)
                : null,
              rewardPi: task.rewardPi,
              xpReward: task.xpReward,
              minXp: task.minXp,
              slots: task.slots,
            },
          });
        }
      }
      console.info("[db-init] database ready (tables + seed checked)");
    })().catch((err) => {
      console.error("[db-init] failed", err);
      initPromise = null; // allow a later request to retry
    });
  }
  return initPromise;
}
