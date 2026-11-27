import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, PageHeader, Stat, Empty, Badge } from "@/components/ui";
import { fmtDate, hours } from "@/lib/format";
import { progressFrom } from "@/lib/progress";
import { Camera, WifiOff } from "lucide-react";

const DAY = 86400000;

export default async function MentorQueue() {
  const u = await requireUser(["MENTOR"]);
  const [queue, mentees, signedThisMonth] = await Promise.all([
    prisma.logbookEntry.findMany({ where: { status: "PENDING", OR: [{ mentorId: u.id }, { learner: { mentorId: u.id } }] }, orderBy: { submittedAt: "asc" }, include: { learner: true, evidence: { select: { id: true } }, project: true } }),
    prisma.user.findMany({ where: { mentorId: u.id, role: "LEARNER" }, include: { template: true, entries: { include: { evidence: { select: { id: true } } } }, placements: true } }),
    prisma.signOff.count({ where: { mentorId: u.id, createdAt: { gte: new Date(Date.now() - 30 * DAY) } } }),
  ]);
  const atRisk = mentees.map((m) => ({ m, p: progressFrom(m) })).filter((x) => x.p.atRisk);
  const oldest = queue[0] ? Math.floor((Date.now() - queue[0].submittedAt.getTime()) / DAY) : 0;
  return (
    <div className="space-y-4">
      <PageHeader title="Sign-off queue" subtitle={`${u.name} ${u.title ?? ""} - ${mentees.length} learners`} />
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Waiting" value={queue.length} tone={queue.length ? "gold" : "green"} hint={queue.length ? `oldest ${oldest} d` : "all clear"} />
        <Stat label="Signed (30 d)" value={signedThisMonth} tone="green" />
        <Stat label="At risk" value={atRisk.length} tone={atRisk.length ? "red" : "green"} />
      </div>
      <Card title="Entries waiting for you" className="p-0 sm:p-0">
        {queue.length === 0 ? <div className="p-4"><Empty>Nothing to sign. Nice work.</Empty></div> : (
          <ul className="divide-y divide-slate-100">
            {queue.map((e) => {
              const age = Math.floor((Date.now() - e.submittedAt.getTime()) / DAY);
              return (
                <li key={e.id}>
                  <Link href={`/mentor/entries/${e.id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-navy-900">{e.learner.name}</div>
                      <div className="truncate text-sm text-slate-700">{e.activity}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span>{fmtDate(e.date)}</span><span>{e.outcomeCode}</span><span>{hours(e.hours)}</span>
                        {e.evidence.length > 0 && <span className="inline-flex items-center gap-0.5"><Camera size={12} /> {e.evidence.length}</span>}
                        {e.capturedOffline && <span className="inline-flex items-center gap-0.5"><WifiOff size={12} /> offline</span>}
                      </div>
                    </div>
                    <Badge tone={age > 7 ? "red" : age > 3 ? "amber" : "slate"}>{age === 0 ? "today" : `${age} d`}</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {atRisk.length > 0 && (
        <Card title="Learners who need a check-in">
          <ul className="space-y-2 text-sm">
            {atRisk.map(({ m, p }) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2"><Link href={`/learners/${m.id}`} className="font-semibold text-navy-900 hover:underline">{m.name}</Link><span className="text-xs text-orange-700">{p.flags.join(" - ")}</span></li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
