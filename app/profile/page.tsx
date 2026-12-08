"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

interface MeUser {
  username: string;
  kycStatus: string;
  xp: number;
  level: string;
  nextLevel: { name: string; xpNeeded: number } | null;
  levelProgress: number;
  totalEarnedPi: number;
  tasksCompleted: number;
}

interface HistoryRow {
  id: string;
  taskTitle: string;
  taskType: string;
  status: string;
  rejectReason: string | null;
  xpEarned: number;
  rewardPi: number;
  paymentStatus: string | null;
  txid: string | null;
  createdAt: string;
}

function PaymentBadge({ row }: { row: HistoryRow }) {
  if (row.status !== "approved") {
    return <span className="text-zinc-600">—</span>;
  }
  if (row.paymentStatus === "completed") {
    return (
      <span>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
          Completed
        </span>
        {row.txid && (
          <span className="mt-1 block font-mono text-[11px] text-zinc-500">
            tx {row.txid.slice(0, 8)}…{row.txid.slice(-6)}
          </span>
        )}
      </span>
    );
  }
  if (row.paymentStatus === "failed") {
    return (
      <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300">
        Payout failed — logged
      </span>
    );
  }
  return (
    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
      Pending
    </span>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<MeUser | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/me").then(async (res) => {
        if (res.status === 401) {
          router.replace("/");
          throw new Error("unauthenticated");
        }
        if (!res.ok) throw new Error("me failed");
        return (await res.json()).user as MeUser;
      }),
      fetch("/api/profile").then(async (res) => {
        if (!res.ok) throw new Error("profile failed");
        return (await res.json()).history as HistoryRow[];
      }),
    ])
      .then(([me, rows]) => {
        if (active) {
          setUser(me);
          setHistory(rows);
        }
      })
      .catch((err: Error) => {
        if (active && err.message !== "unauthenticated") {
          setError("Could not load your profile. Please try again.");
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6">
        <p className="text-red-300">{error}</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950">
        <p className="animate-pulse text-zinc-400">Loading profile...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <button
          onClick={() => router.push("/tasks")}
          className="mb-6 text-sm text-zinc-500 hover:text-zinc-300"
        >
          ← All tasks
        </button>

        <motion.header
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 rounded-3xl border border-purple-500/20 bg-zinc-900 p-6"
        >
          <div className="mb-1 flex items-center justify-between">
            <p className="text-sm text-zinc-400">@{user.username}</p>
            <span className="rounded-full bg-purple-600/20 px-3 py-1 text-xs font-semibold text-purple-300">
              {user.level}
            </span>
          </div>
          <p className="mb-4 text-2xl font-bold text-white">
            {user.xp} XP
            {user.nextLevel && (
              <span className="ml-2 text-sm font-normal text-zinc-500">
                {user.nextLevel.xpNeeded} XP to {user.nextLevel.name}
              </span>
            )}
          </p>
          <div className="mb-5 h-2.5 overflow-hidden rounded-full bg-zinc-800">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.round(user.levelProgress * 100)}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="h-full rounded-full bg-purple-500 shadow-[0_0_12px_rgba(147,51,234,0.8)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl bg-zinc-950/60 p-3">
              <p className="text-lg font-bold text-purple-300">
                {user.totalEarnedPi} Pi
              </p>
              <p className="text-xs text-zinc-500">Total Pi earned</p>
            </div>
            <div className="rounded-2xl bg-zinc-950/60 p-3">
              <p className="text-lg font-bold text-purple-300">
                {user.tasksCompleted}
              </p>
              <p className="text-xs text-zinc-500">Tasks completed</p>
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-zinc-600">
            KYC: {user.kycStatus === "verified" ? "✅ Verified" : "Not verified"}
          </p>
        </motion.header>

        <h1 className="mb-4 text-xl font-bold text-white">History</h1>
        {history.length === 0 ? (
          <p className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center text-sm text-zinc-500">
            No tasks yet. Complete your first task and it will show up here.
          </p>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-zinc-900 text-xs uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-3 font-medium">Task</th>
                  <th className="px-4 py-3 font-medium">XP</th>
                  <th className="px-4 py-3 font-medium">Pi</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr
                    key={row.id}
                    className="border-t border-zinc-800 bg-zinc-900/50 align-top"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-100">{row.taskTitle}</p>
                      <p className="text-xs text-zinc-500">
                        {new Date(row.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                        })}{" "}
                        ·{" "}
                        {row.status === "approved" ? (
                          <span className="text-emerald-400">Approved</span>
                        ) : (
                          <span className="text-red-400">Rejected</span>
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-zinc-200">
                      {row.xpEarned > 0 ? `+${row.xpEarned}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-zinc-200">
                      {row.status === "approved" ? row.rewardPi : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentBadge row={row} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
