"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

interface MeUser {
  uid: string;
  username: string;
  kycStatus: "unverified" | "verified";
  kycSource: string | null;
  kycVerifiedAt: string | null;
  xp: number;
  totalEarnedPi: number;
  tasksCompleted: number;
}

export default function VerifyPage() {
  const router = useRouter();
  const [user, setUser] = useState<MeUser | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/");
          return;
        }
        if (!res.ok) throw new Error("Could not load your account");
        const data = (await res.json()) as { user: MeUser };
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setLoadError("Could not load your account. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleAttest = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/kyc/attest", { method: "POST" });
      if (!res.ok) throw new Error("Attestation failed");
      const data = (await res.json()) as { user: MeUser };
      setUser(data.user);
    } catch {
      setLoadError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  };

  if (loadError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-6">
        <p className="text-red-300">{loadError}</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950">
        <p className="animate-pulse text-zinc-400">Loading your account...</p>
      </main>
    );
  }

  if (user.kycStatus === "verified") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md text-center"
        >
          <div className="mb-4 text-5xl">✅</div>
          <h1 className="mb-2 text-3xl font-bold text-white">You are verified</h1>
          <p className="mb-8 text-zinc-400">
            Welcome, @{user.username}. Your KYC gate is passed.
          </p>
          <div className="mb-8 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xl font-bold text-purple-300">{user.xp}</p>
              <p className="text-xs text-zinc-500">XP</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xl font-bold text-purple-300">
                {user.totalEarnedPi}
              </p>
              <p className="text-xs text-zinc-500">Pi earned</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <p className="text-xl font-bold text-purple-300">
                {user.tasksCompleted}
              </p>
              <p className="text-xs text-zinc-500">Tasks done</p>
            </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => router.push("/tasks")}
            className="mb-6 rounded-full bg-purple-600 px-8 py-3.5 font-semibold text-white shadow-[0_0_25px_rgba(147,51,234,0.6)] transition-colors hover:bg-purple-500"
          >
            Browse tasks
          </motion.button>
          <br />
          <button
            onClick={handleLogout}
            className="text-sm text-zinc-500 underline-offset-4 hover:text-zinc-300 hover:underline"
          >
            Log out
          </button>
        </motion.div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <h1 className="mb-2 text-center text-3xl font-bold text-white">
          Verify you are a real Pioneer
        </h1>
        <p className="mb-8 text-center text-zinc-400">
          True Pioneer only pays real, KYC-verified humans — that is what keeps
          bots out and task rewards worth earning.
        </p>

        <div className="mb-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <ol className="list-decimal space-y-3 pl-5 text-sm text-zinc-300">
            <li>Open the Pi app and go to the KYC section in Pi Browser.</li>
            <li>Complete Pi KYC there, if you have not already.</li>
            <li>Come back here and confirm below.</li>
          </ol>
          <p className="mt-4 text-xs leading-relaxed text-zinc-500">
            Why in the Pi app? Pi runs KYC itself and does not share a Pioneer&apos;s
            KYC status with third-party apps, so True Pioneer cannot check it
            automatically. Your confirmation is recorded with a timestamp.
          </p>
        </div>

        <label className="mb-6 flex cursor-pointer items-start gap-3 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-purple-600"
          />
          I confirm I have completed KYC in the Pi app.
        </label>

        <motion.button
          whileHover={{ scale: confirmed ? 1.03 : 1 }}
          whileTap={{ scale: confirmed ? 0.97 : 1 }}
          onClick={handleAttest}
          disabled={!confirmed || submitting}
          className="w-full rounded-full bg-purple-600 px-8 py-3.5 font-semibold text-white shadow-[0_0_25px_rgba(147,51,234,0.6)] transition-colors hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
        >
          {submitting ? "Confirming..." : "Confirm & Continue"}
        </motion.button>

        <button
          onClick={handleLogout}
          className="mt-6 w-full text-center text-sm text-zinc-500 underline-offset-4 hover:text-zinc-300 hover:underline"
        >
          Log out
        </button>
      </motion.div>
    </main>
  );
}
