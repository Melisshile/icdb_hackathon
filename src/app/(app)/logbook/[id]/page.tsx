import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseOutcomes } from "@/lib/templates";
import { Card, EntryStatusBadge, PageHeader } from "@/components/ui";
import { EvidenceList } from "@/components/EvidenceList";
import { EvidenceUploader } from "@/components/EvidenceUploader";
import { ResubmitForm } from "@/components/ResubmitForm";
import { fmtDate, fmtDateTime, hours } from "@/lib/format";
import { ShieldCheck } from "lucide-react";

export default async function EntryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const u = await requireUser(["LEARNER"]);
  const { id } = await params;
  const { saved } = await searchParams;
  const e = await prisma.logbookEntry.findUnique({ where: { id }, include: { evidence: true, template: true, project: true, mentor: true, signOffs: { orderBy: { createdAt: "desc" }, include: { mentor: true } } } });
  if (!e || e.learnerId !== u.id) notFound();
  const outcome = parseOutcomes(e.template.outcomes).find((o) => o.code === e.outcomeCode);
  const last = e.signOffs[0];
  const editable = e.status === "PENDING" || e.status === "REVISION";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader back="/logbook" title={e.activity} subtitle={`${fmtDate(e.date)} - ${hours(e.hours)} - ${e.project?.name ?? "No project"}`} actions={<EntryStatusBadge status={e.status} />} />
      {saved && <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">Saved. {e.mentor?.name ?? "Your mentor"} has been notified to sign it off.</div>}
      {e.status === "REVISION" && last && (
        <div className="rounded-xl border-2 border-orange-400 bg-orange-50 p-3 text-sm text-orange-900"><b>{last.mentor.name} asked for changes:</b> {last.comment}</div>
      )}
      <Card title="Entry">
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Outcome</dt><dd className="font-semibold text-navy-900">{e.outcomeCode} {outcome?.title}</dd></div>
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Template</dt><dd>{e.template.name}</dd></div>
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Mentor</dt><dd>{e.mentor?.name ?? "-"}</dd></div>
          <div><dt className="text-xs font-semibold text-slate-500 uppercase">Submitted</dt><dd>{fmtDateTime(e.submittedAt)}{e.capturedOffline ? " (captured offline)" : ""}</dd></div>
          {e.notes && <div className="sm:col-span-2"><dt className="text-xs font-semibold text-slate-500 uppercase">Notes</dt><dd>{e.notes}</dd></div>}
        </dl>
      </Card>
      <Card title={`Evidence (${e.evidence.length})`}>
        <EvidenceList items={e.evidence} />
        {editable && <div className="mt-3"><EvidenceUploader entryId={e.id} /></div>}
      </Card>
      {e.status === "REVISION" && (
        <Card title="Fix and resubmit"><ResubmitForm id={e.id} activity={e.activity} hours={e.hours} notes={e.notes} /></Card>
      )}
      <Card title="Sign-off history">
        {e.signOffs.length === 0 ? <p className="text-sm text-slate-500">Waiting for {e.mentor?.name ?? "mentor"}.</p> : (
          <ol className="space-y-3">
            {e.signOffs.map((s) => (
              <li key={s.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><span><EntryStatusBadge status={s.decision} /> <b className="ml-1">{s.mentor.name}</b> {s.mentor.title}</span><span className="text-xs text-slate-500">{fmtDateTime(s.createdAt)}</span></div>
                {s.comment && <p className="mt-1 text-slate-700">&ldquo;{s.comment}&rdquo;</p>}
                <Link href={`/verify/${s.verifyCode}`} className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700 hover:underline"><ShieldCheck size={14} /> {s.verifyCode}</Link>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
