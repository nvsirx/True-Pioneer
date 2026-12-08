"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

interface FeedUser {
  username: string;
  xp: number;
  level: string;
  nextLevel: { name: string; xpNeeded: number } | null;
  levelProgress: number;
  totalEarnedPi: number;
  tasksCompleted: number;
}

interface FeedTask {
  id: string;
  title: string;
  type: string;
  instructions: string;
  rewardPi: number;
  xpReward: number;
  minXp: number;
  locked: boolean;
  xpNeeded: number;
  completedByMe: boolean;
}

const TYPE_LABELS: Record<string, string> = {
  categorisation: "🏷️ Categorisation",
  moderation: "🛡️ Moderation",
  survey: "📋 Survey",
};

export default function TasksPage() {
  const router = useRouter();
  const [user, setUser] = useState<FeedUser | null>(null);
  const [tasks, setTasks] = useState<FeedTask[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/tasks")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/");
          return;
        }
        if (res.status === 403) {
          router.replace("/verify");
          return;
        }
        if (!res.ok) throw new Error("feed failed");
        const data = (await res.json()) as { user: FeedUser; tasks: FeedTask[] };
        if (active) {
          setUser(data.user);
          setTasks(data.tasks);
        }
      })
      .catch(() => {
        if (active) setError("Could not load the task feed. Please try again.");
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
        <p className="animate-pulse text-zinc-400">Loading tasks...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        {/* Reputation header */}
        <motion.header
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 rounded-3xl border border-purple-500/20 bg-zinc-900 p-6"
        >
          <div className="mb-1 flex items-center justify-between">
            <p className="text-sm text-zinc-400">@{user.username}</p>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-purple-600/20 px-3 py-1 text-xs font-semibold text-purple-300">
                {user.level}
              </span>
              <button
                onClick={() => router.push("/profile")}
                className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-300 hover:bg-zinc-700"
              >
                Profile
              </button>
            </div>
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
              <p className="text-xs text-zinc-500">Total earned</p>
            </div>
            <div className="rounded-2xl bg-zinc-950/60 p-3">
              <p className="text-lg font-bold text-purple-300">
                {user.tasksCompleted}
              </p>
              <p className="text-xs text-zinc-500">Tasks completed</p>
            </div>
          </div>
        </motion.header>

        {/* Task feed */}
        <h1 className="mb-4 text-xl font-bold text-white">Available tasks</h1>
        <div className="space-y-3">
          {tasks.map((task, i) => (
            <motion.article
              key={task.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`rounded-3xl border p-5 ${
                task.locked
                  ? "border-zinc-800 bg-zinc-900/50 opacity-60"
                  : "border-zinc-800 bg-zinc-900"
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <p className="text-xs font-medium text-zinc-400">
                  {TYPE_LABELS[task.type] ?? task.type}
                </p>
                {task.completedByMe ? (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                    ✓ Completed
                  </span>
                ) : task.locked ? (
                  <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-semibold text-zinc-400">
                    🔒 Locked
                  </span>
                ) : null}
              </div>
              <h2 className="mb-1 text-lg font-semibold text-white">
                {task.title}
              </h2>
              <p className="mb-4 text-sm text-zinc-400">{task.instructions}</p>
              <div className="flex items-center justify-between">
                <div className="flex gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-purple-600/20 px-2.5 py-1 text-purple-300">
                    +{task.rewardPi} Pi
                  </span>
                  <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-zinc-300">
                    +{task.xpReward} XP
                  </span>
                </div>
                {task.locked ? (
                  <p className="text-xs text-zinc-500">
                    Needs {task.xpNeeded} more XP
                  </p>
                ) : task.completedByMe ? null : (
                  <button
                    onClick={() => router.push(`/tasks/${task.id}`)}
                    className="rounded-full bg-purple-600 px-5 py-2 text-sm font-semibold text-white shadow-[0_0_15px_rgba(147,51,234,0.5)] transition-colors hover:bg-purple-500"
                  >
                    Start task
                  </button>
                )}
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </main>
  );
}
