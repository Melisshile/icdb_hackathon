import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { allProjectsCompliance } from "@/lib/compliance";
import { PageHeader, CsdgStatus, CheckIcon, Progress } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { rand, pct, fmtDate } from "@/lib/format";
import { Download } from "lucide-react";

export default async function AdminBuild() {
  await requireUser(["ADMIN"]);
  const rows = await allProjectsCompliance();
  const keys = rows[0]?.checks.map((c) => c.key) ?? [];
  return (
    <div>
      <PageHeader title="BUILD programme compliance" subtitle={`CSDG and Practice Guideline 1a checks across ${rows.length} contracts - generated ${fmtDate(new Date())}`} actions={<div className="flex gap-2"><a className="btn-outline no-print" href="/api/reports/build-csv"><Download size={16} /> CSV</a><PrintButton label="Print report" /></div>} />
      <div className="card overflow-x-auto p-0" tabIndex={0} role="region" aria-label="BUILD compliance table (scrolls sideways)">
        <table className="tbl">
          <thead><tr><th>Contract</th><th>Contractor</th><th>CSDG target</th><th>Achieved</th><th>Status</th>{keys.map((k) => <th key={k} className="text-center">{k}</th>)}<th>Score</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.project.id}>
              <td><Link className="font-semibold hover:underline" href={`/projects/${r.project.id}`}>{r.project.name}</Link><div className="text-xs text-slate-500">{r.project.contractNumber} - {r.project.classOfWorks}</div></td>
              <td className="text-xs">{r.project.contractor.name}<div className="text-slate-500">{r.project.contractor.cidbGrade}</div></td>
              <td>{rand(r.csdg.target)}</td>
              <td className="min-w-28"><div className="text-xs">{rand(r.csdg.achieved)} ({pct(r.csdg.progress)})</div><Progress value={r.csdg.progress} label={`CSDG achieved ${Math.round(r.csdg.progress * 100)}% of target`} tone={r.csdg.status === "BEHIND" ? "red" : r.csdg.status === "AT_RISK" ? "amber" : "green"} /></td>
              <td><CsdgStatus status={r.csdg.status} /></td>
              {r.checks.map((c) => <td key={c.key} className="text-center" title={`${c.label}: ${c.detail}`}><CheckIcon status={c.status} /></td>)}
              <td className="font-bold">{pct(r.score)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-3">{rows[0]?.checks.map((c) => <div key={c.key}><dt className="inline font-bold">{c.key}</dt> <dd className="inline">{c.label} ({c.ref})</dd></div>)}</dl>
    </div>
  );
}
