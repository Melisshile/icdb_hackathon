import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { DemoGate } from "@/components/DemoGate";
import { DemoLogin } from "@/components/DemoLogin";
import { Logo } from "@/components/Logo";
import { isDemoEnabled } from "@/lib/auth";
import { demoAccounts } from "@/lib/demo";
import { DEMO_GATE_COOKIE, demoAccessGranted } from "@/lib/session-token";

export const dynamic = "force-dynamic";

export default async function DemoPage() {
  if (!isDemoEnabled()) notFound();
  const jar = await cookies();
  const open = demoAccessGranted(jar.get(DEMO_GATE_COOKIE)?.value);
  const accounts = open ? await demoAccounts() : [];
  return (
    <div className="min-h-dvh bg-navy-900">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <header className="flex items-center justify-between">
          <Logo />
          <Link href="/" className="text-sm font-semibold text-slate-300 hover:text-white">Real sign-in</Link>
        </header>
        <div className="card mt-8 p-5 sm:p-6">
          <p className="text-xs font-bold tracking-wide text-gold-600 uppercase">Hackathon demonstration</p>
          <h1 className="mt-2 text-2xl font-extrabold text-navy-900">Sign in as a sample person</h1>
          <p className="mt-2 text-sm text-slate-600">
            These accounts are fictional. Use them to walk through a learner, a mentor, a contractor, a partner, and the cidb administrator. People who register on the home page are real accounts: they do not appear here and they cannot switch into these personas.
          </p>
          <div className="mt-4">
            {open ? <DemoLogin accounts={accounts} /> : <DemoGate />}
          </div>
          {accounts.length === 0 && (
            <p className="mt-4 text-sm font-semibold text-red-700">
              No sample accounts are loaded. From the project folder, run the demo seed once against this database.
            </p>
          )}
        </div>
        <p className="mt-6 text-sm text-slate-400">
          Real learners, mentors, and contractors use <Link href="/register" className="font-semibold text-gold-400 hover:underline">registration</Link> and the phone or email code on the home page.
        </p>
      </div>
    </div>
  );
}
