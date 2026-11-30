import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { progressFrom } from "@/lib/progress";
import { Card, PageHeader, Progress, Badge, Empty } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { hours, fmtDate } from "@/lib/format";
import { LEARNER_TYPE_LABEL, type LearnerType } from "@/lib/constants";
import { PG1A_RULES } from "@/lib/cidb-official";

export default async function MentorLearners() {
  const u = await requireUser(["MENTOR"]);
  const [mentees, supervised] = await Promise.all([
    prisma.user.findMany({ where: { mentorId: u.id, role: "LEARNER" }, orderBy: { name: "asc" }, include: { template: true, entries: { include: { evidence: { select: { id: true } } } }, placements: true, evaluationsReceived: { orderBy: { date: "desc" }, take: 1 } } }),
    prisma.placement.findMany({ where: { supervisorId: u.id }, include: { learner: true, project: true } }),
  ]);
  const unsigned = supervised.filter((p) => !p.a4SupervisorSignedAt);
  const artisans = supervised.filter((p) => p.status === "ACTIVE" && p.learner.isArtisan).length;
  return (
    <div className="space-y-4">
      <PageHeader title="My learners" subtitle={`${mentees.length} linked - ${u.yearsExperience ?? "?"} years' experience`} actions={<Link href="/register?assisted=1" className="btn-gold">Register a learner</Link>} />
      {(artisans > PG1A_RULES.maxArtisanLearnersPerSupervisor || (u.yearsExperience ?? 0) < PG1A_RULES.minSupervisorYears) && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-sm text-red-900">
          PG 1a supervision rule: {artisans > PG1A_RULES.maxArtisanLearnersPerSupervisor ? `you supervise ${artisans} artisan learners (max ${PG1A_RULES.maxArtisanLearnersPerSupervisor}). ` : ""}{(u.yearsExperience ?? 0) < PG1A_RULES.minSupervisorYears ? `supervisors need at least ${PG1A_RULES.minSupervisorYears} years' relevant experience.` : ""}
        </div>
      )}
      {unsigned.length > 0 && (
        <Card title="Form A4 agreements to sign">
          <ul className="space-y-2 text-sm">
            {unsigned.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2"><span><b>{p.learner.name}</b> - {p.project.name}</span><span className="flex gap-2"><Link className="btn-outline" href={`/forms/a4/${p.id}`}>Read</Link><ActionButton url={`/api/placements/${p.id}/a4`} className="btn-gold" confirm="I accept the Supervisor responsibilities in Form A4.">Sign as supervisor</ActionButton></span></li>
            ))}
          </ul>
        </Card>
      )}
      {mentees.length === 0 ? <Empty>No learners linked yet.</Empty> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {mentees.map((m) => {
            const p = progressFrom(m);
            return (
              <li key={m.id}>
                <Card>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><Link href={`/learners/${m.id}`} className="font-bold text-navy-900 hover:underline">{m.name}</Link><div className="text-xs text-slate-500">{LEARNER_TYPE_LABEL[m.learnerType as LearnerType]} - {m.discipline}</div></div>
                    {p.atRisk ? <Badge tone="red">At risk</Badge> : p.completed ? <Badge tone="green">Complete</Badge> : <Badge tone="navy">On track</Badge>}
                  </div>
                  <div className="mt-3 text-xs text-slate-600">{hours(p.verified)} of {p.required} h verified{p.pending ? ` - ${hours(p.pending)} pending` : ""}</div>
                  <Progress value={p.hoursPct} label={`Verified hours ${Math.round(p.hoursPct * 100)}%`} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/learners/${m.id}`} className="btn-outline">Profile</Link>
                    {m.templateId === "t-cidb-bld" && <Link href={`/mentor/evaluate/${m.id}`} className="btn-primary">Site logbook evaluation</Link>}
                  </div>
                  {m.evaluationsReceived[0] && <p className="mt-2 text-xs text-slate-500">Last evaluation {fmtDate(m.evaluationsReceived[0].date)} ({m.evaluationsReceived[0].sectionCode})</p>}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
