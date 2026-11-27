import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, Badge } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { ActionButton } from "@/components/ActionButton";
import { A4_LEARNER_RESPONSIBILITIES, A4_SUPERVISOR_RESPONSIBILITIES } from "@/lib/cidb-official";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { NOTIONAL_COST } from "@/lib/constants";

export default async function FormA4({ params }: { params: Promise<{ placementId: string }> }) {
  const u = await requireUser();
  const { placementId } = await params;
  const pl = await prisma.placement.findUnique({ where: { id: placementId }, include: { learner: true, supervisor: true, project: { include: { contractor: true } } } });
  if (!pl) notFound();
  const allowed = u.role === "ADMIN" || u.id === pl.learnerId || u.id === pl.supervisorId || (u.role === "CONTRACTOR" && u.contractorId === pl.project.contractorId);
  if (!allowed) notFound();
  const back = u.role === "LEARNER" ? "/me#a4" : u.role === "MENTOR" ? "/mentor/learners" : `/projects/${pl.projectId}`;
  const sig = (at: Date | null, who: string, mine: boolean) => (
    <div>
      <div className="flex h-12 items-end border-b border-slate-400 pb-1">{at ? <span className="font-serif text-lg italic text-navy-900">{who}</span> : mine ? <ActionButton url={`/api/placements/${pl.id}/a4`} className="btn-gold no-print">Sign now</ActionButton> : <Badge tone="amber">Awaiting signature</Badge>}</div>
      <p className="mt-1 text-xs">{who}{at ? ` - e-signed ${fmtDateTime(at)}` : ""}</p>
    </div>
  );
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={back} title="Form A4 - Supervisor Agreement" actions={<PrintButton />} />
      <article className="card space-y-4 p-6 text-sm print:border-0 print:shadow-none">
        <header className="border-b-4 border-gold-500 pb-3">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">cidb BUILD Programme</p>
          <h1 className="text-xl font-bold text-navy-900">FORM A4: SUPERVISOR AGREEMENT</h1>
        </header>
        <table className="tbl"><tbody>
          <tr><th className="w-1/3">Host employer (contractor)</th><td>{pl.project.contractor.name} ({pl.project.contractor.crsNumber})</td></tr>
          <tr><th>Project / contract</th><td>{pl.project.name} - {pl.project.contractNumber}</td></tr>
          <tr><th>Supervisor</th><td>{pl.supervisor?.name ?? "Not appointed"} {pl.supervisor?.title ?? ""}{pl.supervisor?.yearsExperience != null ? ` - ${pl.supervisor.yearsExperience} years' experience` : ""}</td></tr>
          <tr><th>Learner</th><td>{pl.learner.name} ({pl.learner.learnerNumber}){pl.learner.idNumberMasked ? ` - ID ${pl.learner.idNumberMasked}` : ""}</td></tr>
          <tr><th>Method / trade</th><td>{NOTIONAL_COST[pl.category]?.label} - {pl.trade}</td></tr>
          <tr><th>Period</th><td>{fmtDate(pl.startDate)} for {pl.months} months</td></tr>
        </tbody></table>
        <section><h2 className="font-bold text-navy-900">The Supervisor is responsible for:</h2><ul className="mt-1 list-disc space-y-0.5 pl-5">{A4_SUPERVISOR_RESPONSIBILITIES.map((r) => <li key={r}>{r}</li>)}</ul></section>
        <section><h2 className="font-bold text-navy-900">The Learner agrees:</h2><ul className="mt-1 list-disc space-y-0.5 pl-5">{A4_LEARNER_RESPONSIBILITIES.map((r) => <li key={r}>{r}</li>)}</ul></section>
        <section className="grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2">
          {sig(pl.a4SupervisorSignedAt, pl.supervisor?.name ?? "Supervisor", u.id === pl.supervisorId)}
          {sig(pl.a4LearnerSignedAt, pl.learner.name, u.id === pl.learnerId)}
        </section>
        <p className="text-xs text-slate-500">E-signatures are recorded in the tamper-evident audit trail (action FORM_A4_SIGNED).</p>
      </article>
    </div>
  );
}
