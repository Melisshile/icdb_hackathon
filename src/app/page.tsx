import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, isDemoMode } from "@/lib/auth";
import { ROLE_HOME, type Role } from "@/lib/constants";
import { demoAccounts } from "@/lib/demo";
import { Logo } from "@/components/Logo";
import { DemoLogin } from "@/components/DemoLogin";
import { OtpLogin } from "@/components/OtpLogin";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Landing() {
  const user = await getSessionUser();
  if (user) redirect(ROLE_HOME[user.role as Role]);
  const [accounts, learners, verifiedHours, projects] = await Promise.all([
    isDemoMode() ? demoAccounts() : Promise.resolve([]),
    prisma.user.count({ where: { role: "LEARNER" } }),
    prisma.logbookEntry.aggregate({ _sum: { hours: true }, where: { status: "APPROVED" } }),
    prisma.project.count(),
  ]);
  return (
    <div className="min-h-dvh bg-navy-900">
      <div className="decor bg-[radial-gradient(ellipse_at_top_right,rgba(242,169,0,.25),transparent_55%)]">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
          <header className="flex items-center justify-between">
            <Logo />
            <Link href="/docs/api" className="text-sm font-semibold text-slate-300 hover:text-white">API docs</Link>
          </header>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start">
            <div className="text-white">
              <p className="inline-block rounded-full bg-gold-500/15 px-3 py-1 text-xs font-bold tracking-wide text-gold-400 uppercase">LMS Innovation Hackathon 2026 - Team MHILE</p>
              <h1 className="mt-4 text-3xl leading-tight font-extrabold sm:text-5xl">
                One record from <span className="text-gold-400">registration</span> to <span className="text-gold-400">professional registration</span>.
              </h1>
              <p className="mt-4 max-w-xl text-base text-slate-300">
                Register in minutes on any phone, keep a mentor-verified digital logbook and Portfolio of Evidence, find BUILD placements, and give contractors and the cidb live Skills Standard compliance - shared with partners only with your consent.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/register" className="btn-gold text-base">Register now - takes ~2 minutes</Link>
                <a href="#signin" className="btn border-2 border-slate-500 text-white hover:border-white">I already have an account</a>
              </div>
              <dl className="mt-8 grid max-w-lg grid-cols-3 gap-3">
                {[
                  [learners, "learners registered"],
                  [Math.round(verifiedHours._sum.hours ?? 0).toLocaleString("en-ZA"), "verified logbook hours"],
                  [projects, "BUILD contracts tracked"],
                ].map(([v, l]) => (
                  <div key={String(l)} className="rounded-xl bg-navy-800/80 p-3">
                    <dt className="text-xs text-slate-400">{l}</dt>
                    <dd className="text-2xl font-bold text-white">{v}</dd>
                  </div>
                ))}
              </dl>
              <ul className="mt-8 grid max-w-xl gap-2 text-sm text-slate-300 sm:grid-cols-2">
                {["Works on 3G with Lite mode and offline entries", "Official cidb Site Logbook + UoT WIL + ECSA/SACQSP templates", "Mentor sign-off with SHA-256 + QR verification", "CSDG engine (GG 54575) + Forms A2, A3, A4, A5", "Consent receipts and CBE BNL mock API", "Bulk upload with the cidb PersonUpload template"].map((t) => (
                  <li key={t} className="flex gap-2"><span className="text-gold-400">&#10003;</span>{t}</li>
                ))}
              </ul>
            </div>

            <div id="signin" className="space-y-4">
              {isDemoMode() && (
                <div className="card p-5">
                  <h2 className="text-lg font-bold text-navy-900">Demo: sign in as any role</h2>
                  <p className="mb-3 text-sm text-slate-600">One tap per role. All people and companies are fictional, anonymised sample data.</p>
                  <DemoLogin accounts={accounts} />
                </div>
              )}
              <div className="card p-5">
                <h2 className="text-lg font-bold text-navy-900">Sign in with your phone or email</h2>
                <p className="mb-3 text-sm text-slate-600">No password to remember. We send a 6-digit code.</p>
                <OtpLogin />
              </div>
            </div>
          </div>
          <footer className="mt-12 border-t border-navy-800 pt-4 text-xs text-slate-500">
            Prototype for the cidb LMS Innovation Hackathon, National Construction Summit, Emperors Palace, 1-2 December 2026. Built by Team MHILE - Hilaire Ntibashima and Michael Sibanyoni (Tshwane University of Technology). Not a cidb production system; no real learner data.
          </footer>
        </div>
      </div>
    </div>
  );
}
