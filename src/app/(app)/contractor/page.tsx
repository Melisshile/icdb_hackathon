import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { allProjectsCompliance } from "@/lib/compliance";
import { Badge, Card, PageHeader, Progress, CsdgStatus, Stat, CheckIcon } from "@/components/ui";
import { fmtDateTime, rand, pct } from "@/lib/format";
import { CLASS_OF_WORKS } from "@/lib/constants";
import { FileText } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";

export default async function ContractorHome() {
  const u = await requireUser(["CONTRACTOR"]);
  const rows = await allProjectsCompliance({ contractorId: u.contractorId ?? "-" });
  const target = rows.reduce((a, r) => a + r.csdg.target, 0);
  const achieved = rows.reduce((a, r) => a + r.csdg.achieved, 0);
  const people = rows.reduce((a, r) => a + r.csdg.beneficiaries, 0);
  const alerts = rows.flatMap((r) => r.checks.filter((c) => c.status === "fail").map((c) => ({ r, c })));
  return (
    <div className="space-y-4">
      <PageHeader title="BUILD compliance" subtitle={`${u.contractor?.name ?? ""} - cidb grade ${u.contractor?.cidbGrade ?? ""} - CRS ${u.contractor?.crsNumber ?? ""}`} actions={<Link href="/forms" className="btn-outline"><FileText size={16} /> cidb forms</Link>} />
      <Card title="cidb Register of Contractors">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{u.contractor?.registerCheckedAt ? <><Badge tone={u.contractor.registerSource === "mock" || u.contractor.registerSource === "sample" ? "slate" : /active/i.test(u.contractor.registerStatus ?? "") ? "green" : "amber"}>{u.contractor.registerStatus}</Badge> <span className="ml-1">{u.contractor.registerDesignation ?? ""}</span><span className="block text-xs text-slate-500">Checked {fmtDateTime(u.contractor.registerCheckedAt)}</span></> : <span className="text-slate-600">Your grading has not been checked against the cidb register yet.</span>}</span>
          <ActionButton url="/api/integration/cidb/verify" className="btn-outline" done="Register checked" busyLabel="Checking the cidb register (up to 15 s)...">Check my cidb registration</ActionButton>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="Contracts" value={rows.length} />
        <Stat label="CSDG target" value={rand(target)} tone="gold" />
        <Stat label="Achieved" value={rand(achieved)} hint={pct(target ? achieved / target : 0)} tone="green" />
        <Stat label="Learners placed" value={people} />
      </div>
      {alerts.length > 0 && (
        <Card title="Action needed" className="border-red-200">
          <ul className="space-y-2">{alerts.map(({ r, c }) => <li key={r.project.id + c.key} className="flex items-start gap-2 text-sm"><CheckIcon status="fail" /><span><Link className="font-semibold text-navy-900 hover:underline" href={`/projects/${r.project.id}`}>{r.project.name}</Link>: {c.label} - {c.detail}</span></li>)}</ul>
        </Card>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map((r) => (
          <li key={r.project.id}>
            <Link href={`/projects/${r.project.id}`} className="card block p-4 hover:border-navy-700">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="font-bold text-navy-900">{r.project.name}</h2><p className="text-xs text-slate-500">{r.project.contractNumber} - {CLASS_OF_WORKS[r.project.classOfWorks]?.label} - {rand(r.project.contractValue)}</p></div><CsdgStatus status={r.csdg.status} /></div>
              <div className="mt-3 flex justify-between text-xs"><span>CSDG {rand(r.csdg.achieved)} of {rand(r.csdg.target)}</span><span>{pct(r.csdg.progress)}</span></div>
              <Progress value={r.csdg.progress} label={`CSDG achieved ${Math.round(r.csdg.progress * 100)}% of target`} tone={r.csdg.status === "BEHIND" ? "red" : r.csdg.status === "AT_RISK" ? "amber" : "green"} />
              <div className="mt-3 flex flex-wrap gap-1">{r.checks.map((c) => <span key={c.key} title={`${c.label}: ${c.detail}`} className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"><CheckIcon status={c.status} />{c.key}</span>)}</div>
              <p className="mt-2 text-xs text-slate-500">Compliance {pct(r.score)} - {r.csdg.beneficiaries} learners - status {r.project.status.toLowerCase()}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
