import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, PageHeader, Badge, Empty } from "@/components/ui";
import { fmtDate, splitList } from "@/lib/format";
import { Plus } from "lucide-react";

export default async function ContractorVacancies({ searchParams }: { searchParams: Promise<{ posted?: string; notified?: string }> }) {
  const u = await requireUser(["CONTRACTOR"]);
  const sp = await searchParams;
  const vacancies = await prisma.vacancy.findMany({ where: { contractorId: u.contractorId ?? "-" }, orderBy: { createdAt: "desc" }, include: { project: true, interests: { include: { learner: true }, orderBy: { createdAt: "desc" } } } });
  return (
    <div className="space-y-4">
      <PageHeader title="Vacancies" subtitle="Post opportunities. Only learners who match your rules see them (JOB-2/3)." actions={<Link href="/contractor/vacancies/new" className="btn-primary"><Plus size={18} /> Post vacancy</Link>} />
      {sp.posted && <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">Vacancy posted. {sp.notified ?? 0} matching learner(s) were notified.</div>}
      {vacancies.length === 0 ? <Empty>No vacancies yet.</Empty> : vacancies.map((v) => {
        const rules = [["Disciplines", v.targetDisciplines], ["Levels", v.targetLevels], ["Provinces", v.targetProvinces], ["Learner types", v.targetLearnerTypes]] as const;
        const open = v.status === "OPEN" && v.closingDate >= new Date();
        return (
          <Card key={v.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h2 className="font-bold text-navy-900">{v.title}</h2><p className="text-xs text-slate-500">{v.project?.name ?? "No project"} - {v.municipality}, {v.province} - closes {fmtDate(v.closingDate)}</p></div>
              <div className="flex gap-1">{open ? <Badge tone="green">Open</Badge> : <Badge>Closed</Badge>}<Badge tone="gold">{v.interests.length} interested</Badge></div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1 text-xs">{rules.map(([k, val]) => <span key={k} className="rounded-full bg-slate-100 px-2 py-0.5"><b>{k}:</b> {splitList(val).join(", ") || "any"}</span>)}</div>
            {v.interests.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-sm">
                {v.interests.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><Link className="font-semibold text-navy-900 hover:underline" href={`/learners/${i.learnerId}`}>{i.learner.name}</Link><span className="text-xs text-slate-500">{i.learner.discipline} - {i.learner.level} - {i.learner.province} - {fmtDate(i.createdAt)}</span></li>)}
              </ul>
            )}
          </Card>
        );
      })}
    </div>
  );
}
