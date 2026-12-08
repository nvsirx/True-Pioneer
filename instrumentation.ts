// instrumentation.ts — Next.js server startup hook.
// On deployments with ENABLE_DB_AUTOINIT=true (Vercel + /tmp SQLite),
// prepare the database tables and seed tasks before traffic is served.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureDb } = await import("./lib/db-init");
    await ensureDb();
  }
}
