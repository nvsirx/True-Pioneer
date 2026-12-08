// lib/db.ts — data layer on Prisma + SQLite (PRD stack decision).
// All routes go through this module, so the ORM stays in one place.

import { PrismaClient, type User } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { __tpPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.__tpPrisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__tpPrisma = prisma;
}

export interface DbUser {
  piUid: string;
  username: string;
  kycStatus: "unverified" | "verified";
  kycSource: string | null;
  kycVerifiedAt: string | null;
  xp: number;
  totalEarnedPi: number;
  tasksCompleted: number;
  createdAt: string;
  updatedAt: string;
}

function toDbUser(user: User): DbUser {
  return {
    piUid: user.piUid,
    username: user.username,
    kycStatus: user.kycStatus === "verified" ? "verified" : "unverified",
    kycSource: user.kycSource,
    kycVerifiedAt: user.kycVerifiedAt?.toISOString() ?? null,
    xp: user.xp,
    totalEarnedPi: user.totalEarnedPi,
    tasksCompleted: user.tasksCompleted,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

/** Create the user on first verified Pi login; refresh username after that. */
export async function upsertUserFromPi(
  piUid: string,
  username: string
): Promise<DbUser> {
  const user = await prisma.user.upsert({
    where: { piUid },
    create: { piUid, username },
    update: { username },
  });
  return toDbUser(user);
}

export async function getUser(piUid: string): Promise<DbUser | null> {
  const user = await prisma.user.findUnique({ where: { piUid } });
  return user ? toDbUser(user) : null;
}

/**
 * KYC fallback (Phase 0 spike 2): Pi's /me exposes no KYC status, so the gate
 * records the Pioneer's attestation that they completed KYC inside the Pi app.
 * kyc_source keeps this honest — it never claims an API check happened.
 */
export async function attestKyc(piUid: string): Promise<DbUser | null> {
  try {
    const user = await prisma.user.update({
      where: { piUid },
      data: {
        kycStatus: "verified",
        kycSource: "self_attestation",
        kycVerifiedAt: new Date(),
      },
    });
    return toDbUser(user);
  } catch {
    return null;
  }
}
