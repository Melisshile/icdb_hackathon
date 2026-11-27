import { DISCIPLINES, PROVINCES, LEARNER_TYPES, LEARNER_TYPE_LABEL } from "@/lib/constants";
import type { Filters } from "@/lib/stats";

export function FilterBar({ f, action }: { f: Filters; action: string }) {
  const sel = (name: keyof Filters, label: string, opts: { v: string; l: string }[]) => (
    <label className="text-xs font-semibold text-slate-600">
      {label}
      <select name={name} defaultValue={f[name] ?? "all"} className="input mt-0.5 py-1.5 text-sm">
        <option value="all">All</option>
        {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </label>
  );
  const o = (a: readonly string[]) => a.map((x) => ({ v: x, l: x }));
  return (
    <form action={action} className="no-print card mb-4 grid grid-cols-2 items-end gap-2 p-3 sm:grid-cols-3 lg:grid-cols-6">
      {sel("province", "Province", o(PROVINCES))}
      {sel("gender", "Gender", o(["Female", "Male"]))}
      {sel("learnerType", "Learner type", LEARNER_TYPES.map((t) => ({ v: t, l: LEARNER_TYPE_LABEL[t] })))}
      {sel("discipline", "Discipline", o(DISCIPLINES))}
      {sel("urbanRural", "Urban / rural", o(["Urban", "Rural"]))}
      <div className="flex gap-2"><button className="btn-primary flex-1">Apply</button><a href={action} className="btn-outline">Reset</a></div>
    </form>
  );
}
