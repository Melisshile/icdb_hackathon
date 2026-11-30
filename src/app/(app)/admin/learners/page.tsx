import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { learnerStats, parseFilters } from "@/lib/stats";
import { PageHeader, Progress, Badge } from "@/components/ui";
import { FilterBar } from "@/components/FilterBar";
import { hours, fmtDate } from "@/lib/format";
import { LEARNER_TYPE_LABEL, type LearnerType } from "@/lib/constants";
import { Upload, UserPlus } from "lucide-react";

export default async function AdminLearners({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["ADMIN"]);
  const sp = await searchParams;
  const s = await learnerStats(parseFilters(sp));
  const q = typeof sp.q === "string" ? sp.q.toLowerCase() : "";
  const rows = s.rows.filter((r) => (!sp.risk || r.p.atRisk) && (!q || r.l.name.toLowerCase().includes(q) || (r.l.learnerNumber ?? "").toLowerCase().includes(q))).reverse();
  return (
    <div>
      <PageHeader title="Learners" subtitle={`${rows.length} of ${s.total} shown`} actions={<div className="flex gap-2"><Link href="/import" className="btn-outline"><Upload size={16} /> Bulk upload</Link><Link href="/register?assisted=1" className="btn-primary"><UserPlus size={16} /> Register</Link></div>} />
      <FilterBar f={parseFilters(sp)} action="/admin/learners" />
      <div className="card overflow-x-auto p-0" tabIndex={0} role="region" aria-label="Learners table (scrolls sideways)">
        <table className="tbl"><thead><tr><th>Learner</th><th>Type</th><th>Discipline</th><th>Province</th><th>Verified</th><th>Eligibility</th><th>Status</th><th>Registered</th></tr></thead>
          <tbody>{rows.map(({ l, p }) => (
            <tr key={l.id}>
              <td><Link className="font-semibold hover:underline" href={`/learners/${l.id}`}>{l.name}</Link><div className="font-mono text-xs text-slate-500">{l.learnerNumber}</div></td>
              <td>{LEARNER_TYPE_LABEL[l.learnerType as LearnerType]}</td><td>{l.discipline}</td><td>{l.province}</td>
              <td className="min-w-28"><div className="text-xs">{hours(p.verified)} / {p.required}</div><Progress value={p.hoursPct} label={`Verified hours ${Math.round(p.hoursPct * 100)}% of ${p.required}`} /></td>
              <td>{l.eligibilityStatus === "VERIFIED" ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Pending</Badge>}</td>
              <td>{p.atRisk ? <Badge tone="red">At risk</Badge> : p.completed ? <Badge tone="green">Complete</Badge> : <Badge tone="navy">On track</Badge>}</td>
              <td className="text-xs whitespace-nowrap">{fmtDate(l.createdAt)}<div className="text-slate-500">{l.registeredVia.toLowerCase()}</div></td>
            </tr>
          ))}</tbody></table>
      </div>
    </div>
  );
}
