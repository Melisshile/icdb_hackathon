import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { DemoGate } from "@/components/DemoGate";
import { DemoLogin } from "@/components/DemoLogin";
import { Logo } from "@/components/Logo";
import { demoAccounts } from "@/lib/demo";
import { DEMO_GATE_COOKIE, demoAccessGranted, demoState } from "@/lib/session-token";

export const dynamic = "force-dynamic";

function Friendly({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-4" role="status">
      <p className="font-bold text-navy-900">{title}</p>
      <div className="mt-1 text-sm text-slate-700">{children}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href="/register" className="btn-gold">Register as a new learner</Link>
        <Link href="/#signin" className="btn-outline">Sign in with a code</Link>
      </div>
    </div>
  );
}

export default async function DemoPage() {
  const state = demoState();
  if (state === "off") notFound();
  const jar = await cookies();
  const open = state === "open" && demoAccessGranted(jar.get(DEMO_GATE_COOKIE)?.value);
  const accounts = open ? await demoAccounts() : [];
  return (
    <div className="min-h-dvh bg-navy-900">
      <main id="main" className="mx-auto max-w-3xl px-4 py-8">
        <header className="flex items-center justify-between">
          <Logo />
          <Link href="/" className="text-sm font-semibold text-slate-200 hover:text-white">Real sign-in</Link>
        </header>
        <div className="card mt-8 p-5 sm:p-6">
          <p className="text-xs font-bold tracking-wide text-gold-700 uppercase">Hackathon demonstration</p>
          <h1 className="mt-2 text-2xl font-extrabold text-navy-900">Sign in as a sample person</h1>
          <p className="mt-2 text-sm text-slate-600">
            These accounts are fictional. Use them to walk through a learner, a mentor, a contractor, a partner, and the cidb administrator. People who register on the home page are real accounts: they do not appear here and they cannot switch into these personas.
          </p>
          <div className="mt-4">
            {state === "not-ready" ? (
              <Friendly title="The sample walkthrough opens at the summit">
                The team opens it in the room on 1-2 December. Everything a real learner needs works now.
              </Friendly>
            ) : !open ? (
              <DemoGate />
            ) : accounts.length === 0 ? (
              <Friendly title="Sample accounts are being prepared">
                Please try again in a few minutes. Meanwhile you can register as a new learner and add a logbook entry.
              </Friendly>
            ) : (
              <DemoLogin accounts={accounts} />
            )}
          </div>
        </div>
        <p className="mt-6 text-sm text-slate-300">
          Real learners, mentors, and contractors use <Link href="/register" className="font-semibold text-gold-400 hover:underline">registration</Link> and the phone or email code on the home page.
        </p>
      </main>
    </div>
  );
}
