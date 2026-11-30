import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { loadProjectForCompliance, evaluateProject } from "@/lib/compliance";
import { Card, PageHeader, Progress, CheckIcon, CsdgStatus, Badge, Stat } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { DocsEditor } from "@/components/DocsEditor";
import { fmtDate, rand, pct } from "@/lib/format";
import { CLASS_OF_WORKS, NOTIONAL_COST } from "@/lib/constants";
import { A3_SUPPORTING_DOCS, A2_METHOD_ROWS } from "@/lib/cidb-official";
import { FileSpreadsheet, Printer } from "lucide-react";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(["ADMIN", "CONTRACTOR"]);
  const { id } = await params;
  const p = await loadProjectForCompliance(id);
  if (!p || (u.role === "CONTRACTOR" && p.contractorId !== u.contractorId)) notFound();
  const { csdg, checks, score, completion } = evaluateProject(p);
  const docs = A3_SUPPORTING_DOCS.map((d) => ({ key: d.key, label: d.label }));
  return (
    <div className="space-y-4">
      <PageHeader back={u.role === "ADMIN" ? "/admin/build" : "/contractor"} title={p.name} subtitle={`${p.contractNumber} - ${p.client} - ${p.municipality}, ${p.province}`}
        actions={<div className="flex flex-wrap gap-2">
          <Link className="btn-outline" href={`/forms/a2/${p.id}`}><Printer size={16} /> Form A2</Link>
          <a className="btn-outline" href={`/api/reports/form?projectId=${p.id}&form=A3`}><FileSpreadsheet size={16} /> Form A3 (.xlsx)</a>
          {p.status === "COMPLETED" && <a className="btn-outline" href={`/api/reports/form?projectId=${p.id}&form=A5`}><FileSpreadsheet size={16} /> Form A5 (.xlsx)</a>}
        </div>} />

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="CSDG target (St x Pf)" value={rand(csdg.target)} hint={`${rand(p.contractValue)} x ${pct(csdg.pf, 2)} (${CLASS_OF_WORKS[p.classOfWorks]?.label ?? p.classOfWorks})`} />
        <Stat label="Achieved to date" value={rand(csdg.achieved)} hint={`${pct(csdg.progress)} of target`} tone={csdg.status === "BEHIND" ? "red" : csdg.status === "AT_RISK" ? "amber" : "green"} />
        <Stat label="Beneficiaries" value={csdg.beneficiaries} hint={`Employed share ${pct(csdg.employedShare)}`} tone="gold" />
        <Stat label="Compliance score" value={pct(score)} hint={`Contract ${pct(csdg.elapsed)} elapsed`} tone={score >= 0.85 ? "green" : score >= 0.6 ? "amber" : "red"} />
      </div>

      <Card title="Contract Skills Development Goal (BUILD Skills Standard, GG 54575)" action={<CsdgStatus status={csdg.status} />}>
        <div className="mb-1 flex justify-between text-sm"><span>Achieved {pct(csdg.progress)}</span><span className="text-slate-500">Expected by now {pct(csdg.elapsed)}</span></div>
        <div className="relative"><Progress value={csdg.progress} label={`CSDG achieved ${Math.round(csdg.progress * 100)}% of target`} tone={csdg.status === "BEHIND" ? "red" : csdg.status === "AT_RISK" ? "amber" : "green"} /><span className="absolute top-[-3px] h-4 w-0.5 bg-navy-900" style={{ left: `${Math.min(100, csdg.elapsed * 100)}%` }} aria-hidden /></div>
        <p className="mt-2 text-xs text-slate-500">Planned placements cover {pct(csdg.plannedCoverage)} of the target. Started {fmtDate(p.startDate)}, practical completion {fmtDate(completion)}. Notional monthly costs from Table 3; employed learners capped at 33%.</p>
        <table className="tbl mt-3"><thead><tr><th>Method</th><th>People</th><th>Achieved</th><th>Planned</th></tr></thead>
          <tbody>{A2_METHOD_ROWS.map((m) => { const b = csdg.byMethod[m.method]; return <tr key={m.method}><td>{m.label}</td><td>{b?.people ?? 0}</td><td>{rand(b?.achieved ?? 0)}</td><td>{rand(b?.planned ?? 0)}</td></tr>; })}</tbody></table>
      </Card>

      <Card title="Practice Guideline 1a compliance checks">
        <ul className="divide-y divide-slate-100">
          {checks.map((c) => (
            <li key={c.key} className="flex items-start gap-3 py-2.5">
              <CheckIcon status={c.status} />
              <div className="min-w-0 flex-1"><div className="text-sm font-semibold text-navy-900">{c.label}</div><div className="text-xs text-slate-600">{c.detail} <span className="text-slate-400">- {c.ref}</span></div></div>
              {c.key === "A2" && c.status !== "ok" && <ActionButton url="/api/reports/submit" body={{ projectId: p.id, form: "A2" }} className="btn-gold" confirm="Record Form A2 as submitted to the Employer's Representative?">Submit A2</ActionButton>}
              {c.key === "A3" && (c.status === "fail" || c.status === "warn") && <ActionButton url="/api/reports/submit" body={{ projectId: p.id, form: "A3" }} className="btn-gold" confirm="Record Form A3 for this period as submitted?">Submit A3</ActionButton>}
              {c.key === "A5" && c.status !== "ok" && c.status !== "na" && <ActionButton url="/api/reports/submit" body={{ projectId: p.id, form: "A5" }} className="btn-gold" confirm="Record Form A5 Final Training Report as submitted?">Submit A5</ActionButton>}
            </li>
          ))}
        </ul>
      </Card>

      <Card title={`Learners on this contract (${p.placements.length})`}>
        <table className="tbl"><thead><tr><th>Learner</th><th>Category</th><th>Trade</th><th>Supervisor</th><th>Form A4</th><th>Supporting documents (A3/A5)</th></tr></thead>
          <tbody>{p.placements.map((pl) => (
            <tr key={pl.id}>
              <td><Link className="font-semibold hover:underline" href={`/learners/${pl.learnerId}`}>{pl.learner.name}</Link><div className="text-xs text-slate-500">{pl.learner.idNumberMasked ?? pl.learner.learnerNumber}{pl.employed ? " - employed" : ""}</div></td>
              <td>{NOTIONAL_COST[pl.category]?.label}</td><td>{pl.trade}</td>
              <td>{pl.supervisor?.name ?? <Badge tone="red">none</Badge>}{pl.supervisor && (pl.supervisor.yearsExperience ?? 0) < 3 && <div><Badge tone="amber">{pl.supervisor.yearsExperience} yrs</Badge></div>}</td>
              <td><Link href={`/forms/a4/${pl.id}`}>{pl.a4LearnerSignedAt && pl.a4SupervisorSignedAt ? <Badge tone="green">Signed</Badge> : <Badge tone="amber">Open</Badge>}</Link></td>
              <td><DocsEditor placementId={pl.id} docs={docs} initial={JSON.parse(pl.supportingDocs || "{}")} /></td>
            </tr>
          ))}</tbody></table>
      </Card>

      <Card title="Reports submitted to the Employer's Representative">
        {p.reports.length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">{p.reports.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 py-1.5"><span><Badge tone="navy">Form {r.form}</Badge> period to {fmtDate(r.periodEnd)}</span><span className="font-mono text-xs text-slate-500">{fmtDate(r.createdAt)} - {r.sha256.slice(0, 12)}</span></li>)}</ul>
        )}
        <p className="mt-2 text-xs text-slate-500">Official blank templates: <Link className="underline" href="/forms">cidb forms library</Link>. Generated workbooks follow the same columns as the official Form A3 / A5.</p>
      </Card>
    </div>
  );
}
