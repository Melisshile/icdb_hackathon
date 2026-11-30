import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { learnerProgress } from "@/lib/progress";
import { matchVacancy } from "@/lib/matching";
import { Card, EntryStatusBadge, Progress, Ring, Badge } from "@/components/ui";
import { fmtDate, hours } from "@/lib/format";
import { LEARNER_TYPE_LABEL, type LearnerType } from "@/lib/constants";
import { Plus, QrCode, ShieldCheck, Briefcase } from "lucide-react";
import { MentorLinkForm } from "@/components/MentorLinkForm";

export default async function Home({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const u = await requireUser(["LEARNER"]);
  const sp = await searchParams;
  const [prog, recent, vacancies, placements, consents, evals] = await Promise.all([
    learnerProgress(u.id),
    prisma.logbookEntry.findMany({ where: { learnerId: u.id }, orderBy: { date: "desc" }, take: 4 }),
    prisma.vacancy.findMany({ where: { status: "OPEN", closingDate: { gte: new Date() } } }),
    prisma.placement.findMany({ where: { learnerId: u.id }, include: { project: { include: { contractor: true } } } }),
    prisma.consent.count({ where: { userId: u.id, status: "GIVEN" } }),
    prisma.siteEvaluation.count({ where: { learnerId: u.id, learnerAcknowledgedAt: null } }),
  ]);
  const p = prog!;
  const matches = vacancies.filter((v) => matchVacancy(v, u).ok).length;
  const placement = placements.find((x) => x.status === "ACTIVE") ?? placements[0];

  return (
    <div className="space-y-4">
      {sp.welcome && (
        <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 text-sm text-emerald-900">
          <b>You are registered!</b> Learner number {u.learnerNumber}{u.registrationMs ? ` - done in ${Math.round(u.registrationMs / 1000)} seconds` : ""}. Add your first logbook entry below.
        </div>
      )}
      <div>
        <p className="text-sm text-slate-500">Molo, {u.firstName ?? u.name}</p>
        <h1 className="text-2xl font-bold text-navy-900">My BUILD Passport</h1>
      </div>

      <Card>
        <div className="flex items-center gap-4">
          <Ring value={p.hoursPct} label="Verified hours" />
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{u.template?.name ?? "No template"}</div>
            <div className="text-lg font-bold text-navy-900">{hours(p.verified)} of {p.required} h verified</div>
            <div className="text-sm text-slate-600">
              {LEARNER_TYPE_LABEL[u.learnerType as LearnerType]} {u.mentor ? `- Mentor: ${u.mentor.name} ${u.mentor.title ?? ""}` : ""}
            </div>
            {placement && <div className="text-sm text-slate-600">Project: {placement.project.name} (Method {placement.method})</div>}
            <div className="mt-1 flex flex-wrap gap-1">
              {u.eligibilityStatus === "VERIFIED" ? <Badge tone="green">Registered with cidb</Badge> : <Badge tone="amber">cidb eligibility pending</Badge>}
              <Badge tone="gold">PoE readiness {Math.round(p.poeReadiness * 100)}%</Badge>
            </div>
          </div>
        </div>
      </Card>

      {!u.mentor && (
        <Card title="No mentor linked yet">
          <p className="text-sm text-slate-700">Your entries are saved and will wait until a mentor or site supervisor is linked. Add your mentor&apos;s cellphone or email, or ask your contractor or the cidb team to link you.</p>
          <MentorLinkForm />
        </Card>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Link href="/logbook?status=PENDING" className="card p-3"><div className="text-[11px] font-semibold text-slate-500 uppercase">To sign</div><div className="text-lg font-bold text-navy-900">{hours(p.pending)}</div></Link>
        <Link href="/logbook" className="card p-3"><div className="text-[11px] font-semibold text-slate-500 uppercase">Evidence</div><div className="text-lg font-bold text-navy-900">{p.evidence} items</div></Link>
        <Link href="/jobs" className="card p-3"><div className="text-[11px] font-semibold text-slate-500 uppercase">Matches</div><div className="text-lg font-bold text-navy-900">{matches} jobs</div></Link>
      </div>

      {(p.revision > 0 || evals > 0 || placements.some((x) => !x.a4LearnerSignedAt)) && (
        <Card title="Needs your attention">
          <ul className="space-y-2 text-sm">
            {p.revision > 0 && <li><Link className="font-semibold text-orange-700 hover:underline" href="/logbook?status=REVISION">{p.revision} entr{p.revision === 1 ? "y needs" : "ies need"} changes from your mentor &rarr;</Link></li>}
            {evals > 0 && <li><Link className="font-semibold text-navy-700 hover:underline" href="/me#site-logbook">{evals} site logbook evaluation(s) to acknowledge &rarr;</Link></li>}
            {placements.filter((x) => !x.a4LearnerSignedAt).map((x) => <li key={x.id}><Link className="font-semibold text-navy-700 hover:underline" href="/me#a4">Sign your Form A4 Supervisor Agreement for {x.project.name} &rarr;</Link></li>)}
          </ul>
        </Card>
      )}

      <Card title="Competency coverage">
        <ul className="space-y-3">
          {p.coverage.map((c) => (
            <li key={c.code}>
              <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate"><b className="text-navy-900">{c.code}</b> {c.title}</span><span className="shrink-0 text-slate-500">{Math.round(c.hours)}/{c.targetHours} h{c.activitiesRequired ? ` - ${c.activitiesDone}/${c.activitiesRequired} codes` : ""}</span></div>
              <Progress value={c.pct} label={`${c.code} ${c.title}: ${Math.round(c.pct * 100)}% of target hours`} tone={c.pct >= 1 ? "green" : c.pct < 0.34 ? "amber" : "navy"} />
            </li>
          ))}
        </ul>
        {p.gaps.length > 0 && <p className="mt-3 text-sm font-semibold text-orange-700">Gap: {p.gaps.slice(0, 2).join(", ")} - ask your mentor for exposure.</p>}
      </Card>

      <div className="grid gap-2 sm:grid-cols-2">
        <Link href="/logbook/new" className="btn-primary py-4 text-base"><Plus size={20} /> Add today&apos;s entry</Link>
        <Link href="/me#poe" className="btn-outline py-4 text-base"><QrCode size={20} /> Share my verified PoE</Link>
      </div>

      <Card title="Recent entries" action={<Link href="/logbook" className="text-sm font-semibold text-navy-700">All</Link>}>
        <ul className="divide-y divide-slate-100">
          {recent.map((e) => (
            <li key={e.id}>
              <Link href={`/logbook/${e.id}`} className="flex items-center justify-between gap-2 py-2.5">
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-navy-900">{e.activity}</span><span className="text-xs text-slate-500">{fmtDate(e.date)} - {e.outcomeCode} - {hours(e.hours)}</span></span>
                <EntryStatusBadge status={e.status} />
              </Link>
            </li>
          ))}
          {recent.length === 0 && <li className="py-3 text-sm text-slate-500">No entries yet.</li>}
        </ul>
      </Card>

      <div className="grid gap-2 sm:grid-cols-2">
        <Link href="/consent" className="card flex items-center gap-3 p-4"><ShieldCheck className="text-emerald-600" /><span><b className="block text-navy-900">Sharing & consent</b><span className="text-sm text-slate-600">{consents} partner(s) can see your record</span></span></Link>
        <Link href="/jobs" className="card flex items-center gap-3 p-4"><Briefcase className="text-gold-600" /><span><b className="block text-navy-900">Opportunities</b><span className="text-sm text-slate-600">{matches} vacancies match your profile</span></span></Link>
      </div>
    </div>
  );
}
