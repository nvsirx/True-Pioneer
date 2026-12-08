"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  motion,
  AnimatePresence,
  animate,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { getLevelProgress } from "@/lib/levels";

interface TaskDetail {
  id: string;
  title: string;
  type: string;
  instructions: string;
  payload: {
    emoji?: string;
    text?: string;
    options?: string[];
    questions?: Array<{ id: string; text: string; options: string[] }>;
  };
  rewardPi: number;
  xpReward: number;
  minXp: number;
}

interface ApprovedResult {
  status: "approved";
  xpAwarded: number;
  oldXp: number;
  newXp: number;
  level: string;
  leveledUp: boolean;
  rewardPi: number;
  paymentStatus: "completed" | "failed";
  txid: string | null;
}

type Result = ApprovedResult | { status: "rejected"; reason: string } | null;

/** Animated XP counter + progress ring — the Phase 3 wow moment. */
function XpRing({ result }: { result: ApprovedResult }) {
  const progress = useMotionValue(getLevelProgress(result.oldXp));
  const counter = useMotionValue(result.oldXp);
  const rounded = useTransform(counter, (v) => Math.round(v).toString());

  const target = result.leveledUp ? 1 : getLevelProgress(result.newXp);
  const R = 52;
  const C = 2 * Math.PI * R;
  const dashOffset = useTransform(progress, (p) => C * (1 - p));

  useEffect(() => {
    const p = animate(progress, target, { duration: 1.4, ease: "easeOut" });
    const c = animate(counter, result.newXp, { duration: 1.4, ease: "easeOut" });
    return () => {
      p.stop();
      c.stop();
    };
  }, [progress, counter, target, result.newXp]);

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-32 w-32">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            strokeWidth="9"
            className="stroke-zinc-800"
          />
          <motion.circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            className="stroke-purple-500"
            strokeDasharray={C}
            style={{ strokeDashoffset: dashOffset }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span className="text-3xl font-bold text-white">
            {rounded}
          </motion.span>
          <span className="text-xs text-zinc-500">XP</span>
        </div>
      </div>
      <p className="mt-3 text-lg font-semibold text-emerald-300">
        +{result.xpAwarded} XP earned
      </p>
      {result.leveledUp ? (
        <motion.p
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.9, type: "spring", stiffness: 200 }}
          className="mt-2 rounded-full bg-purple-600 px-4 py-1.5 text-sm font-bold text-white shadow-[0_0_20px_rgba(147,51,234,0.7)]"
        >
          🎉 Level up — you are now {result.level}!
        </motion.p>
      ) : (
        <p className="mt-2 text-sm text-zinc-400">Level: {result.level}</p>
      )}
      {result.paymentStatus === "completed" ? (
        <p className="mt-2 text-xs text-emerald-400">
          💸 {result.rewardPi} Test-Pi sent to your wallet
          {result.txid
            ? ` (tx ${result.txid.slice(0, 8)}…${result.txid.slice(-6)})`
            : ""}
        </p>
      ) : (
        <p className="mt-2 text-xs text-amber-400">
          Your {result.rewardPi} Test-Pi payout could not be sent just now —
          it is logged on your profile and will be reconciled. Your XP is
          safe.
        </p>
      )}
    </div>
  );
}

export default function TaskWork({ id }: { id: string }) {
  const router = useRouter();

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [completedByMe, setCompletedByMe] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);

  const [choice, setChoice] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [surveyAnswers, setSurveyAnswers] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/tasks/${id}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/");
          return;
        }
        if (res.status === 403) {
          const data = await res.json().catch(() => ({}));
          if (data.code === "KYC_REQUIRED") {
            router.replace("/verify");
            return;
          }
          if (active) {
            setLockedMessage(
              `This task is locked. You need ${data.xpNeeded ?? ""} more XP to open it.`
            );
          }
          return;
        }
        if (res.status === 404) {
          if (active) setLoadError("This task could not be found.");
          return;
        }
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        if (active) {
          setTask(data.task as TaskDetail);
          setCompletedByMe(Boolean(data.completedByMe));
        }
      })
      .catch(() => {
        if (active) setLoadError("Could not load this task. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [id, router]);

  const canSubmit =
    task?.type === "survey"
      ? (task.payload.questions ?? []).every((q) => surveyAnswers[q.id])
      : Boolean(choice);

  const handleSubmit = async () => {
    if (!task || submitting) return;
    setSubmitting(true);
    setResult(null);
    try {
      const body =
        task.type === "survey"
          ? { answers: surveyAnswers }
          : { answer: choice, ...(choice === "Unsafe" ? { reason } : {}) };
      const res = await fetch(`/api/tasks/${task.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.status === 409) {
        setCompletedByMe(true);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "submit failed");
      setResult(data as Result);
      if (data.status === "approved") setCompletedByMe(true);
    } catch {
      setResult({
        status: "rejected",
        reason: "Something went wrong submitting. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError || lockedMessage) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 text-center">
        <p className="mb-6 text-zinc-300">{loadError ?? lockedMessage}</p>
        <button
          onClick={() => router.push("/tasks")}
          className="rounded-full bg-purple-600 px-6 py-2.5 font-semibold text-white hover:bg-purple-500"
        >
          Back to tasks
        </button>
      </main>
    );
  }

  if (!task) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950">
        <p className="animate-pulse text-zinc-400">Loading task...</p>
      </main>
    );
  }

  const approved = result?.status === "approved" ? result : null;

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <button
          onClick={() => router.push("/tasks")}
          className="mb-6 text-sm text-zinc-500 hover:text-zinc-300"
        >
          ← All tasks
        </button>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6"
        >
          <div className="mb-1 flex gap-2 text-xs font-semibold">
            <span className="rounded-full bg-purple-600/20 px-2.5 py-1 text-purple-300">
              +{task.rewardPi} Pi
            </span>
            <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-zinc-300">
              +{task.xpReward} XP
            </span>
          </div>
          <h1 className="mb-1 text-2xl font-bold text-white">{task.title}</h1>
          <p className="mb-6 text-sm text-zinc-400">{task.instructions}</p>

          {/* ---- Categorisation ---- */}
          {task.type === "categorisation" && (
            <div>
              <div className="mb-6 flex items-center justify-center rounded-3xl bg-zinc-950/70 py-10 text-8xl">
                {task.payload.emoji}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(task.payload.options ?? []).map((option) => (
                  <button
                    key={option}
                    onClick={() => setChoice(option)}
                    disabled={Boolean(approved)}
                    className={`rounded-2xl border px-4 py-3.5 font-semibold transition-colors ${
                      choice === option
                        ? "border-purple-500 bg-purple-600/25 text-white"
                        : "border-zinc-700 bg-zinc-950/50 text-zinc-300 hover:border-zinc-500"
                    } disabled:opacity-60`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ---- Moderation ---- */}
          {task.type === "moderation" && (
            <div>
              <blockquote className="mb-6 rounded-3xl bg-zinc-950/70 p-6 text-lg leading-relaxed text-zinc-100">
                “{task.payload.text}”
              </blockquote>
              <div className="grid grid-cols-2 gap-3">
                {(task.payload.options ?? ["Safe", "Unsafe"]).map((option) => (
                  <button
                    key={option}
                    onClick={() => setChoice(option)}
                    disabled={Boolean(approved)}
                    className={`rounded-2xl border px-4 py-3.5 font-semibold transition-colors ${
                      choice === option
                        ? option === "Safe"
                          ? "border-emerald-500 bg-emerald-600/20 text-white"
                          : "border-red-500 bg-red-600/20 text-white"
                        : "border-zinc-700 bg-zinc-950/50 text-zinc-300 hover:border-zinc-500"
                    } disabled:opacity-60`}
                  >
                    {option === "Safe" ? "✅ Safe" : "🚩 Unsafe"}
                  </button>
                ))}
              </div>
              <AnimatePresence>
                {choice === "Unsafe" && !approved && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Why is it unsafe? (e.g. scam, abuse, spam)"
                      className="mt-4 w-full rounded-2xl border border-zinc-700 bg-zinc-950/70 px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:border-purple-500 focus:outline-none"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ---- Survey ---- */}
          {task.type === "survey" && (
            <div className="space-y-6">
              {(task.payload.questions ?? []).map((q) => (
                <fieldset key={q.id}>
                  <legend className="mb-3 font-medium text-zinc-100">
                    {q.text}
                  </legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {q.options.map((option) => (
                      <button
                        key={option}
                        onClick={() =>
                          setSurveyAnswers((prev) => ({ ...prev, [q.id]: option }))
                        }
                        disabled={Boolean(approved)}
                        className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                          surveyAnswers[q.id] === option
                            ? "border-purple-500 bg-purple-600/25 text-white"
                            : "border-zinc-700 bg-zinc-950/50 text-zinc-300 hover:border-zinc-500"
                        } disabled:opacity-60`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          {/* ---- Result / submit ---- */}
          <div className="mt-8">
            <AnimatePresence mode="wait">
              {approved ? (
                <motion.div
                  key="approved"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-6"
                >
                  <motion.button
                    initial={{ backgroundColor: "#7c3aed" }}
                    animate={{ backgroundColor: "#059669" }}
                    className="mb-6 w-full rounded-full px-8 py-3.5 font-semibold text-white"
                    disabled
                  >
                    ✓ Approved
                  </motion.button>
                  <XpRing result={approved} />
                  <button
                    onClick={() => router.push("/tasks")}
                    className="mt-6 w-full rounded-full bg-purple-600 px-8 py-3 font-semibold text-white hover:bg-purple-500"
                  >
                    Back to tasks
                  </button>
                </motion.div>
              ) : result?.status === "rejected" ? (
                <motion.div
                  key={`rejected-${result.reason}`}
                  initial={{ x: 0 }}
                  animate={{ x: [0, -10, 10, -6, 6, 0] }}
                  transition={{ duration: 0.4 }}
                  className="rounded-3xl border border-red-500/30 bg-red-500/5 p-5 text-center"
                >
                  <p className="mb-4 text-sm text-red-200">{result.reason}</p>
                  <button
                    onClick={() => setResult(null)}
                    className="rounded-full bg-zinc-800 px-6 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
                  >
                    Try again
                  </button>
                </motion.div>
              ) : completedByMe ? (
                <motion.p
                  key="done"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center text-sm text-emerald-300"
                >
                  ✓ You have already completed this task.
                </motion.p>
              ) : (
                <motion.button
                  key="submit"
                  whileHover={{ scale: canSubmit ? 1.03 : 1 }}
                  whileTap={{ scale: canSubmit ? 0.97 : 1 }}
                  onClick={handleSubmit}
                  disabled={!canSubmit || submitting}
                  className="w-full rounded-full bg-purple-600 px-8 py-3.5 font-semibold text-white shadow-[0_0_25px_rgba(147,51,234,0.6)] transition-colors hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                >
                  {submitting ? "Checking your work..." : "Submit"}
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
