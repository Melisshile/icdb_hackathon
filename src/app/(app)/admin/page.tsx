import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { learnerStats, parseFilters } from "@/lib/stats";
import { allProjectsCompliance } from "@/lib/compliance";
import { Card, PageHeader, Stat, Bars, Badge } from "@/components/ui";
import { FilterBar } from "@/components/FilterBar";
import { hours, pct, rand } from "@/lib/format";
import { LEARNER_TYPE_LABEL, type LearnerType } from "@/lib/constants";
import { Download } from "lucide-react";

export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser(["ADMIN"]);
  const sp = await searchParams;
  const f = parseFilters(sp);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  const [s, projects, pendingSignoffs, bnl] = await Promise.all([
    learnerStats(f),
    allProjectsCompliance(),
    prisma.logbookEntry.count({ where: { status: "PENDING" } }),
    prisma.integrationEvent.groupBy({ by: ["status"], _count: true }),
  ]);
  const target = projects.reduce((a, r) => a + r.csdg.target, 0);
  const achieved = projects.reduce((a, r) => a + r.csdg.achieved, 0);
  const behind = projects.filter((r) => r.csdg.status === "BEHIND" || r.checks.some((c) => c.status === "fail"));
  return (
    <div>
      <PageHeader title="National overview" subtitle="cidb Learner Management System - all registered learners (DASH-1)" actions={<a className="btn-outline" href={`/api/reports/learners-csv${qs ? `?${qs}` : ""}`}><Download size={16} /> Export CSV</a>} />
      <FilterBar f={f} action="/admin" />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="Registered learners" value={s.total} hint={`${pct(s.womenShare)} women - ${pct(s.youthShare)} youth`} />
        <Stat label="Placed on BUILD projects" value={s.placed} hint={`${s.completedPlacements} completed placements`} tone="gold" />
        <Stat label="Completions" value={s.completions} hint={`avg PoE readiness ${pct(s.avgReadiness)}`} tone="green" />
        <Stat label="At risk" value={s.atRisk.length} hint={`${pendingSignoffs} sign-offs pending`} tone={s.atRisk.length ? "red" : "green"} />
        <Stat label="Verified hours" value={hours(s.verifiedHours)} hint={`${hours(s.pendingHours)} pending`} tone="green" />
        <Stat label="CSDG target (all contracts)" value={rand(target)} hint={`${projects.length} contracts`} tone="gold" />
        <Stat label="CSDG achieved" value={rand(achieved)} hint={pct(target ? achieved / target : 0)} tone="green" />
        <Stat label="CBE BNL syncs" value={bnl.find((b) => b.status === "ACCEPTED")?._count ?? 0} hint={`${bnl.find((b) => b.status === "FAILED")?._count ?? 0} failed`} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Registrations per month"><Bars data={s.months} /></Card>
        <Card title="By province"><Bars data={s.byProvince} /></Card>
        <Card title="By learner type"><Bars data={s.byType.map((x) => ({ ...x, label: LEARNER_TYPE_LABEL[x.label as LearnerType] ?? x.label }))} /></Card>
        <Card title="By discipline"><Bars data={s.byDiscipline} /></Card>
        <Card title="Gender and urban / rural"><Bars data={[...s.byGender, ...s.byUrbanRural]} /></Card>
        <Card title="Registration channel"><Bars data={s.byChannel} /></Card>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Contracts needing attention" action={<Link className="text-sm font-semibold text-navy-700" href="/admin/build">All contracts</Link>}>
          <ul className="space-y-2 text-sm">{behind.map((r) => <li key={r.project.id} className="flex flex-wrap items-center justify-between gap-2"><Link href={`/projects/${r.project.id}`} className="font-semibold hover:underline">{r.project.name}</Link><span className="flex flex-wrap gap-1">{r.checks.filter((c) => c.status === "fail").map((c) => <Badge key={c.key} tone="red">{c.key}</Badge>)}<Badge tone={r.csdg.status === "BEHIND" ? "red" : "slate"}>{pct(r.csdg.progress)} CSDG</Badge></span></li>)}{behind.length === 0 && <li className="text-slate-500">All contracts compliant.</li>}</ul>
        </Card>
        <Card title="Learners at risk" action={<Link className="text-sm font-semibold text-navy-700" href="/admin/learners?risk=1">All</Link>}>
          <ul className="space-y-2 text-sm">{s.atRisk.slice(0, 8).map((r) => <li key={r.l.id} className="flex flex-wrap justify-between gap-2"><Link href={`/learners/${r.l.id}`} className="font-semibold hover:underline">{r.l.name}</Link><span className="text-xs text-orange-700">{r.p.flags[0]}</span></li>)}</ul>
        </Card>
      </div>
    </div>
  );
}
