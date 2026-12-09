import { NextResponse } from "next/server";
import { PI_API_BASE } from "@/lib/pi";
import { prisma } from "@/lib/db";

// TEMPORARY DIAGNOSTIC ENDPOINT — added 9 Dec 2026 to debug the Pi login
// hang on the Vercel deployment. Reports booleans and reachability only,
// never secret values. REMOVE before the Pi Next submission.
export async function GET() {
  const env = {
    PI_API_KEY: Boolean(process.env.PI_API_KEY),
    PI_WALLET_PRIVATE_SEED: Boolean(process.env.PI_WALLET_PRIVATE_SEED),
    SESSION_SECRET_OK: Boolean(
      process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ),
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    ENABLE_DB_AUTOINIT: process.env.ENABLE_DB_AUTOINIT === "true",
    NODE_ENV: process.env.NODE_ENV ?? null,
  };

  // Can this serverless function reach the Pi Platform API at all?
  // A 401 with a dummy token is a SUCCESS here — it proves reachability.
  let piApi: { reachable: boolean; httpStatus: number | null; error?: string } =
    { reachable: false, httpStatus: null };
  try {
    const res = await fetch(`${PI_API_BASE}/me`, {
      headers: { Authorization: "Bearer debug-dummy-token" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    piApi = { reachable: true, httpStatus: res.status };
  } catch (err) {
    piApi = {
      reachable: false,
      httpStatus: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  // Is the database alive and seeded on this deployment?
  let db: { ok: boolean; taskCount: number | null; error?: string } = {
    ok: false,
    taskCount: null,
  };
  try {
    const taskCount = await prisma.task.count();
    db = { ok: true, taskCount };
  } catch (err) {
    db = {
      ok: false,
      taskCount: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  return NextResponse.json({
    service: "true-pioneer-debug",
    timestamp: new Date().toISOString(),
    env,
    piApi,
    db,
  });
}
