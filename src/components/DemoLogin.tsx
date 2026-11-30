"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DemoAccount } from "./RoleSwitcher";

const ROLES: { role: string; title: string; hint: string }[] = [
  { role: "LEARNER", title: "Learner / Student / Candidate", hint: "Logbook, PoE, jobs, consent" },
  { role: "MENTOR", title: "Mentor / Site supervisor", hint: "Sign-offs, site logbook rubric" },
  { role: "CONTRACTOR", title: "Contractor / Client", hint: "CSDG, Forms A2-A5, vacancies" },
  { role: "PARTNER", title: "University / Professional body", hint: "Consented learners only" },
  { role: "ADMIN", title: "cidb Administrator", hint: "Dashboards, BNL, audit" },
];

export function DemoLogin({ accounts }: { accounts: DemoAccount[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  async function go(id: string) {
    setBusy(id);
    const res = await fetch("/api/auth/demo-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: id }) });
    const d = (await res.json()) as { home?: string };
    router.push(d.home ?? "/");
    router.refresh();
  }
  return (
    <div className="space-y-3">
      {ROLES.map((r) => {
        const list = accounts.filter((a) => a.role === r.role);
        if (list.length === 0) return null;
        return (
          <div key={r.role}>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-bold text-navy-900">{r.title}</span>
              <span className="text-xs text-slate-600">{r.hint}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-2">
              {list.map((a) => (
                <button key={a.id} type="button" disabled={!!busy} onClick={() => go(a.id)} className="rounded-lg border-2 border-slate-200 px-2.5 py-1.5 text-left text-xs hover:border-gold-500 hover:bg-gold-300/20 disabled:opacity-60">
                  <span className="block font-semibold text-navy-900">{busy === a.id ? "Signing in..." : a.name}</span>
                  <span className="block text-slate-600">{a.detail}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
