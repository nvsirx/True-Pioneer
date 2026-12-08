import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — True Pioneer",
  description: "How True Pioneer handles Pioneer data.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <Link
          href="/"
          className="mb-6 inline-block text-sm text-zinc-500 hover:text-zinc-300"
        >
          ← True Pioneer
        </Link>

        <h1 className="mb-2 text-3xl font-bold text-white">Privacy Policy</h1>
        <p className="mb-8 text-sm text-zinc-500">
          True Pioneer · Last updated 8 December 2026
        </p>

        <div className="space-y-6 text-[15px] leading-relaxed text-zinc-300">
          <section>
            <h2 className="mb-2 text-lg font-semibold text-white">
              What True Pioneer is
            </h2>
            <p>
              True Pioneer is a micro-task marketplace for Pi Network
              Pioneers. Verified Pioneers complete small digital tasks
              (surveys, image categorisation and text moderation), earn Pi
              rewards, and build a reputation score that unlocks
              higher-paying tasks.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-white">
              Data we collect
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-zinc-100">Pi account identity:</strong>{" "}
                your Pi user ID and username, received from Pi Network when
                you sign in with the Pi SDK. We never receive your Pi
                password.
              </li>
              <li>
                <strong className="text-zinc-100">Verification record:</strong>{" "}
                whether you have confirmed (attested) that you completed KYC
                inside the Pi app, and when. Pi does not share KYC status or
                KYC documents with third-party apps, and we never receive or
                store any identity documents.
              </li>
              <li>
                <strong className="text-zinc-100">Task activity:</strong> the
                tasks you open, your answers, whether they were approved,
                and the XP you earned.
              </li>
              <li>
                <strong className="text-zinc-100">Payment records:</strong>{" "}
                the amount of each Pi reward, its status, and the blockchain
                transaction ID once a payment completes.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-white">
              How we use it
            </h2>
            <p>
              Only to run the service: signing you in, gating tasks to
              verified Pioneers, checking answers, paying rewards to your Pi
              wallet, and maintaining your reputation level and history. We
              do not sell personal data, and we do not use your data for
              advertising.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-white">
              Pi payments
            </h2>
            <p>
              Rewards are paid from the True Pioneer app wallet to your Pi
              wallet using Pi Network&apos;s official App-to-User payment
              system. Payment processing is performed by Pi Network; the
              resulting transaction IDs are public blockchain records.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-white">
              Sharing
            </h2>
            <p>
              We share data only with Pi Network, as required for sign-in and
              payments through its platform APIs. We do not share your data
              with other third parties.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-white">
              Retention and your choices
            </h2>
            <p>
              Your account, task and payment records are kept while your
              True Pioneer account exists so your reputation and history stay
              intact. You may request deletion of your True Pioneer data by
              contacting the developer through the app&apos;s Pi Ecosystem
              listing; deletion removes your account, submissions and XP
              history from our database. Blockchain transaction records
              cannot be altered or deleted.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-white">Changes</h2>
            <p>
              If this policy changes, the updated version will be published
              on this page with a new date.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
