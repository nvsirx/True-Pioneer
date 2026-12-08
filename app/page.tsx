"use client";

import { useEffect, useState, useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

// Pi SDK is loaded beforeInteractive, so window.Pi is already present
// at hydration when inside Pi Browser. useSyncExternalStore reads that
// external state without a setState-in-effect (Next.js 16 lint rule).
const subscribe = () => () => {};
const getPiSnapshot = () =>
  typeof window !== "undefined" && typeof window.Pi !== "undefined";
const getServerSnapshot = () => false;

export default function Home() {
  const router = useRouter();
  const isPiBrowser = useSyncExternalStore(
    subscribe,
    getPiSnapshot,
    getServerSnapshot
  );
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Already signed in? Go straight to the KYC gate / verified home.
  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((res) => {
        if (active && res.ok) router.replace("/verify");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  const onIncompletePaymentFound = useCallback((payment: PiPayment) => {
    console.log("onIncompletePaymentFound", payment);
    // TODO: Send payment.identifier to your backend to complete/cancel it
  }, []);

  useEffect(() => {
    if (window.Pi) {
      try {
        window.Pi.init({
          version: "2.0",
          sandbox: process.env.NEXT_PUBLIC_PI_SANDBOX !== "false",
        });
      } catch (error) {
        console.error("Pi SDK init failed:", error);
      }
    }
  }, []);

  const handleLogin = async () => {
    if (!window.Pi) return;

    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const authResult: PiAuthResult = await window.Pi.authenticate(
        ["username", "payments"],
        onIncompletePaymentFound
      );

      console.log("authResult", authResult);

      // Phase 1: verify the token on our server (Pi /me is the source of
      // truth) and start the session cookie before entering the app.
      const res = await fetch("/api/pi/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: authResult.accessToken }),
      });
      if (!res.ok) throw new Error("Server verification failed");

      router.push("/verify");
    } catch (error) {
      console.error("Pi authentication failed:", error);
      setAuthError("Login failed. Please try again inside Pi Browser.");
      setIsAuthenticating(false);
    }
  };

  // PiNet: this landing page is fully viewable in any browser. Only the
  // login action itself requires Pi Browser — content is never blocked
  // behind authentication (PiNet developer guidance).
  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12 text-center"
        >
          <h1 className="mb-3 text-4xl font-bold tracking-tight text-white">
            True Pioneer
          </h1>
          <p className="mx-auto mb-8 max-w-md text-zinc-400">
            A trust-first micro-task marketplace. Verified Pioneers complete
            small tasks, earn Pi, and build a reputation that unlocks
            higher-paying work.
          </p>

          {isPiBrowser ? (
            <>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleLogin}
                disabled={isAuthenticating}
                className="rounded-full bg-purple-600 px-8 py-3.5 font-semibold text-white shadow-[0_0_25px_rgba(147,51,234,0.6)] transition-colors hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isAuthenticating ? "Connecting..." : "Login with Pi"}
              </motion.button>
              {authError && (
                <p className="mt-6 text-sm text-red-300">{authError}</p>
              )}
            </>
          ) : (
            <div className="mx-auto max-w-md rounded-2xl border border-purple-500/30 bg-purple-500/10 p-5">
              <p className="mb-1 font-medium text-purple-200">
                You&apos;re viewing the public preview
              </p>
              <p className="text-sm text-zinc-400">
                To log in and earn Pi, open True Pioneer inside the Pi
                Browser app — sign-in and payments use the Pi SDK, which only
                runs there.
              </p>
            </div>
          )}
        </motion.div>

        <section className="mb-12">
          <h2 className="mb-4 text-center text-lg font-semibold text-white">
            How it works
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                step: "1 · Verify",
                text: "Sign in with Pi and pass the KYC gate to prove you are a real Pioneer.",
              },
              {
                step: "2 · Complete tasks",
                text: "Surveys, image labelling and moderation — each checked instantly.",
              },
              {
                step: "3 · Earn & level up",
                text: "Pi lands in your wallet and XP raises your reputation level.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5"
              >
                <p className="mb-2 text-sm font-bold text-purple-300">
                  {item.step}
                </p>
                <p className="text-sm leading-relaxed text-zinc-400">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="mb-4 text-center text-lg font-semibold text-white">
            Sample tasks
          </h2>
          <div className="space-y-3">
            {[
              {
                icon: "🐕",
                title: "Label the animal",
                meta: "Categorisation · Novice",
                reward: "+0.1 Pi · +20 XP",
              },
              {
                icon: "🛡️",
                title: "Moderate the message",
                meta: "Moderation · Trusted",
                reward: "+0.25 Pi · +30 XP",
              },
              {
                icon: "📋",
                title: "Survey: the Pioneer economy",
                meta: "Survey · Expert",
                reward: "+0.5 Pi · +50 XP",
              },
            ].map((task) => (
              <div
                key={task.title}
                className="flex items-center justify-between rounded-3xl border border-zinc-800 bg-zinc-900 p-5"
              >
                <div className="flex items-center gap-4">
                  <span className="text-3xl">{task.icon}</span>
                  <div>
                    <p className="font-semibold text-white">{task.title}</p>
                    <p className="text-xs text-zinc-500">{task.meta}</p>
                  </div>
                </div>
                <span className="rounded-full bg-purple-600/20 px-3 py-1 text-xs font-semibold text-purple-300">
                  {task.reward}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-zinc-600">
            Reputation levels: Novice → Trusted (50 XP) → Expert (150 XP) →
            Elite (300 XP)
          </p>
        </section>

        <footer className="text-center text-xs text-zinc-600">
          <a href="/privacy" className="underline-offset-4 hover:underline">
            Privacy Policy
          </a>
          <span className="mx-2">·</span>
          Built on Pi Network
        </footer>
      </div>
    </main>
  );
}
