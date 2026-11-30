import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseOutcomes } from "@/lib/templates";
import { learnerProgress } from "@/lib/progress";
import { Card, EntryStatusBadge, PageHeader, Progress } from "@/components/ui";
import { EvidenceList } from "@/components/EvidenceList";
import { SignOffForm } from "@/components/SignOffForm";
import { fmtDate, fmtDateTime, hours } from "@/lib/format";
import { ShieldCheck } from "lucide-react";

export default async function ReviewEntry({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(["MENTOR"]);
  const { id } = await params;
  const e = await prisma.logbookEntry.findUnique({ where: { id }, include: { learner: true, evidence: true, template: true, project: true, signOffs: { orderBy: { createdAt: "desc" }, include: { mentor: true } } } });
  if (!e || (e.mentorId !== u.id && e.learner.mentorId !== u.id)) notFound();
  const [prog, next] = await Promise.all([
    learnerProgress(e.learnerId),
    prisma.logbookEntry.findFirst({ where: { status: "PENDING", id: { not: e.id }, OR: [{ mentorId: u.id }, { learner: { mentorId: u.id } }] }, orderBy: { submittedAt: "asc" }, select: { id: true } }),
  ]);
  const outcome = parseOutcomes(e.template.outcomes).find((o) => o.code === e.outcomeCode);
  const cov = prog?.coverage.find((c) => c.code === e.outcomeCode);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader back="/mentor" title={e.learner.name} subtitle={`${e.learner.learnerNumber} - ${e.template.name}`} actions={<EntryStatusBadge status={e.status} />} />
      <Card>
        <h2 className="text-lg font-bold text-navy-900">{e.activity}</h2>
        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Date</dt><dd>{fmtDate(e.date)}</dd></div>
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Hours</dt><dd className="font-bold">{hours(e.hours)}</dd></div>
          <div className="col-span-2"><dt className="text-xs font-semibold text-slate-500 uppercase">Outcome</dt><dd>{e.outcomeCode} {outcome?.title}</dd></div>
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Project</dt><dd>{e.project?.name ?? "-"}</dd></div>
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Submitted</dt><dd>{fmtDateTime(e.submittedAt)}{e.capturedOffline ? " (offline)" : ""}</dd></div>
          {e.notes && <div className="col-span-2"><dt className="text-xs font-semibold text-slate-500 uppercase">Notes</dt><dd>{e.notes}</dd></div>}
        </dl>
        {cov && (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
            <div className="mb-1 flex justify-between"><span>{e.outcomeCode} verified so far</span><span>{Math.round(cov.hours)}/{cov.targetHours} h</span></div>
            <Progress value={cov.pct} label={`Outcome coverage ${Math.round(cov.pct * 100)}%`} tone="navy" />
          </div>
        )}
      </Card>
      <Card title={`Evidence (${e.evidence.length})`}><EvidenceList items={e.evidence} /></Card>
      {e.status === "PENDING" ? (
        <Card title="Your decision"><SignOffForm entryId={e.id} next={next ? `/mentor/entries/${next.id}` : null} /></Card>
      ) : (
        <Card title="Sign-off history">
          <ul className="space-y-2 text-sm">
            {e.signOffs.map((s) => (
              <li key={s.id} className="rounded-xl border border-slate-200 p-3"><EntryStatusBadge status={s.decision} /> <b>{s.mentor.name}</b> {fmtDateTime(s.createdAt)} {s.comment && <p className="mt-1">&ldquo;{s.comment}&rdquo;</p>}<Link className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-emerald-700" href={`/verify/${s.verifyCode}`}><ShieldCheck size={14} />{s.verifyCode}</Link></li>
            ))}
          </ul>
          <Link className="btn-primary mt-3" href={next ? `/mentor/entries/${next.id}` : "/mentor"}>{next ? "Next in queue" : "Back to queue"}</Link>
        </Card>
      )}
    </div>
  );
}
