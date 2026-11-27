import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { progressFrom } from "@/lib/progress";
import { Card, PageHeader, Progress, Badge, Empty } from "@/components/ui";
import { hours } from "@/lib/format";
import { NOTIONAL_COST } from "@/lib/constants";

export default async function ContractorLearners() {
  const u = await requireUser(["CONTRACTOR"]);
  const cid = u.contractorId ?? "-";
  const [placements, interests] = await Promise.all([
    prisma.placement.findMany({ where: { project: { contractorId: cid } }, orderBy: { startDate: "desc" }, include: { project: true, supervisor: true, learner: { include: { template: true, entries: { include: { evidence: { select: { id: true } } } }, placements: true } } } }),
    prisma.interest.findMany({
      where: { vacancy: { contractorId: cid } },
      include: { vacancy: { select: { title: true } }, learner: { select: { id: true, name: true, learnerNumber: true, discipline: true, level: true, entries: { where: { status: "APPROVED" }, select: { hours: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return (
    <div className="space-y-4">
      <PageHeader title="Learners" subtitle="Progress of learners on your contracts. Evidence files stay with the mentor (SEC-1)." />
      <Card title={`On your contracts (${placements.length})`}>
        {placements.length === 0 ? <Empty>No placements.</Empty> : (
          <table className="tbl"><thead><tr><th>Learner</th><th>Project</th><th>Category</th><th>Supervisor</th><th>Verified hours</th><th>Status</th></tr></thead>
            <tbody>{placements.map((pl) => { const p = progressFrom(pl.learner); return (
              <tr key={pl.id}><td><Link className="font-semibold hover:underline" href={`/learners/${pl.learnerId}`}>{pl.learner.name}</Link><div className="text-xs text-slate-500">{pl.trade}</div></td><td>{pl.project.name}</td><td>{NOTIONAL_COST[pl.category]?.label}{pl.employed ? " (employed)" : ""}</td><td>{pl.supervisor?.name ?? "-"}</td><td className="min-w-32"><div className="text-xs">{hours(p.verified)} / {p.required} h</div><Progress value={p.hoursPct} /></td><td>{p.atRisk ? <Badge tone="red">At risk</Badge> : p.completed ? <Badge tone="green">Complete</Badge> : <Badge tone="navy">On track</Badge>}</td></tr>
            ); })}</tbody></table>
        )}
      </Card>
      <Card title={`Expressed interest in your vacancies (${interests.length})`}>
        {interests.length === 0 ? <p className="text-sm text-slate-500">No interest yet.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">{interests.map((i) => <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2"><span><Link className="font-semibold hover:underline" href={`/learners/${i.learnerId}`}>{i.learner.name}</Link><span className="text-slate-500"> - {i.learner.learnerNumber}</span> - {i.vacancy.title}</span><span className="text-xs text-slate-500">{i.learner.discipline} - {i.learner.level} - {hours(i.learner.entries.reduce((sum, entry) => sum + entry.hours, 0))} verified</span></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
