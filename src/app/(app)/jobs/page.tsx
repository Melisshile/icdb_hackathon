import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { matchVacancy } from "@/lib/matching";
import { Card, PageHeader, Empty, Badge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { fmtDate } from "@/lib/format";
import { CONTRACTOR_PARTNER_ID } from "@/lib/constants";
import Link from "next/link";
import { MapPin, Calendar, Banknote } from "lucide-react";

export default async function Jobs() {
  const u = await requireUser(["LEARNER"]);
  const [vacancies, mine, consent] = await Promise.all([
    prisma.vacancy.findMany({ where: { status: "OPEN", closingDate: { gte: new Date() } }, include: { contractor: { select: { id: true, name: true, cidbGrade: true, province: true } }, project: { select: { id: true, name: true } } }, orderBy: { closingDate: "asc" } }),
    prisma.interest.findMany({ where: { learnerId: u.id } }),
    prisma.consent.findUnique({ where: { userId_partnerId: { userId: u.id, partnerId: CONTRACTOR_PARTNER_ID } } }),
  ]);
  const matched = vacancies.map((v) => ({ v, m: matchVacancy(v, u) })).filter((x) => x.m.ok);
  const hidden = vacancies.length - matched.length;
  const interested = new Set(mine.map((i) => i.vacancyId));
  return (
    <div>
      <PageHeader title="Opportunities" subtitle={`Matched to you: ${u.discipline} - ${u.level} - ${u.province}`} />
      {consent?.status !== "GIVEN" && (
        <div className="mb-4 rounded-xl border-2 border-gold-500 bg-gold-300/20 p-3 text-sm">You can browse, but contractors only see your anonymous profile after you allow <b>job matching</b> on the <Link className="font-semibold underline" href="/consent">Sharing</Link> page.</div>
      )}
      {matched.length === 0 ? <Empty>No vacancies match your profile right now. We will notify you when one does.</Empty> : (
        <ul className="space-y-3">
          {matched.map(({ v, m }) => (
            <li key={v.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-navy-900">{v.title}</h2>
                    <p className="text-sm text-slate-600">{v.contractor.name} ({v.contractor.cidbGrade}){v.project ? ` - ${v.project.name}` : ""}</p>
                  </div>
                  {interested.has(v.id) ? <Badge tone="green">Interest sent</Badge> : <Badge tone="gold">Matches you</Badge>}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1"><MapPin size={14} /> {v.municipality}, {v.province}</span>
                  <span className="inline-flex items-center gap-1"><Calendar size={14} /> Closes {fmtDate(v.closingDate)}</span>
                  {v.stipend && <span className="inline-flex items-center gap-1"><Banknote size={14} /> {v.stipend}</span>}
                </div>
                <p className="mt-2 text-sm text-slate-700">{v.description}</p>
                <p className="mt-2 text-xs text-slate-500">Why you see this: {m.reasons.join(" - ") || "open to all"}</p>
                <div className="mt-3">
                  {interested.has(v.id) ? (
                    <ActionButton url={`/api/vacancies/${v.id}/interest`} method="DELETE" className="btn-outline">Withdraw interest</ActionButton>
                  ) : (
                    <ActionButton url={`/api/vacancies/${v.id}/interest`} body={{ message: "" }} className="btn-gold" done="Sent - the contractor can now see your verified summary.">I&apos;m interested</ActionButton>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-center text-xs text-slate-500">{hidden} other vacanc{hidden === 1 ? "y is" : "ies are"} hidden because the contractor targeted a different discipline, level, province or learner type (JOB-2).</p>
    </div>
  );
}
