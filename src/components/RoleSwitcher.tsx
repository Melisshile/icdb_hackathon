"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type DemoAccount = { id: string; name: string; role: string; detail: string };

const ROLE_GROUP: Record<string, string> = {
  LEARNER: "Learners / students / candidates",
  MENTOR: "Mentors / site supervisors",
  CONTRACTOR: "Contractors / clients",
  PARTNER: "Universities / professional bodies",
  ADMIN: "cidb administrators",
};

export function RoleSwitcher({ accounts, currentId, compact = false }: { accounts: DemoAccount[]; currentId?: string; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go(id: string) {
    setBusy(true);
    const res = await fetch("/api/auth/demo-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: id }) });
    const data = (await res.json()) as { home?: string };
    router.push(data.home ?? "/");
    router.refresh();
    setBusy(false);
  }
  const groups = Object.keys(ROLE_GROUP);
  return (
    <label className={`flex items-center gap-2 ${compact ? "" : "w-full"}`}>
      <span className="sr-only">Switch demo role</span>
      <select
        className={`rounded-lg border border-navy-600 bg-navy-800 px-2 py-1.5 text-xs font-semibold text-white ${compact ? "max-w-[11rem]" : "w-full"}`}
        value={currentId ?? ""}
        disabled={busy}
        onChange={(e) => e.target.value && go(e.target.value)}
        aria-label="Switch demo role"
      >
        {!currentId && <option value="">Choose a demo account...</option>}
        {groups.map((g) => (
          <optgroup key={g} label={ROLE_GROUP[g]}>
            {accounts
              .filter((a) => a.role === g)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} - {a.detail}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
