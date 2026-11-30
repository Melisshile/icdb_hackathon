import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { progressFrom } from "@/lib/progress";
import { Card, PageHeader, Progress, Badge, Stat, Empty } from "@/components/ui";
import { fmtDate, hours } from "@/lib/format";
import { LEARNER_TYPE_LABEL, type LearnerType } from "@/lib/constants";

export default async function PartnerHome() {
  const u = await requireUser(["PARTNER"]);
  const pid = u.partnerId ?? "-";
  const consents = await prisma.consent.findMany({
    where: { partnerId: pid, status: { in: ["GIVEN", "WITHDRAWN"] } },
    orderBy: { updatedAt: "desc" },
    include: { user: { include: { template: true, mentor: true, entries: { include: { evidence: { select: { id: true } } } }, placements: true } } },
  });
  const active = consents.filter((c) => c.status === "GIVEN");
  const rows = active.map((c) => ({ c, p: progressFrom(c.user) }));
  return (
    <div className="space-y-4">
      <PageHeader title={u.partner?.name ?? "Partner"} subtitle={`You see only learners who chose to share with ${u.partner?.code}. Scope: ${u.partner?.sharedData}`} />
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Consented learners" value={active.length} tone="green" />
        <Stat label="PoE-ready (100% hours)" value={rows.filter((r) => r.p.hoursPct >= 1).length} tone="gold" />
        <Stat label="Withdrawn" value={consents.length - active.length} tone="red" />
      </div>
      <Card title="Learners" className="overflow-x-auto" scrollLabel="Consented learners table (scrolls sideways)">
        {rows.length === 0 ? <Empty>No learner has shared their record with you yet.</Empty> : (
          <table className="tbl"><thead><tr><th>Learner</th><th>Type / discipline</th><th>Mentor</th><th>Verified</th><th>Consent</th><th></th></tr></thead>
            <tbody>{rows.map(({ c, p }) => (
              <tr key={c.id}>
                <td><Link className="font-semibold hover:underline" href={`/learners/${c.userId}`}>{c.user.name}</Link><div className="font-mono text-xs text-slate-500">{c.user.learnerNumber}</div></td>
                <td>{LEARNER_TYPE_LABEL[c.user.learnerType as LearnerType]}<div className="text-xs text-slate-500">{c.user.discipline}</div></td>
                <td className="text-xs">{c.user.mentor?.name} {c.user.mentor?.title}</td>
                <td className="min-w-28"><div className="text-xs">{hours(p.verified)} / {p.required}</div><Progress value={p.hoursPct} label={`Verified hours ${Math.round(p.hoursPct * 100)}% of ${p.required}`} /></td>
                <td className="text-xs">{c.givenAt ? fmtDate(c.givenAt) : "-"}<div className="font-mono text-slate-500">{c.receiptNo}</div></td>
                <td><a className="btn-outline px-2 py-1 text-xs" href={`/api/poe?learnerId=${c.userId}&format=pdf`}>PoE</a></td>
              </tr>
            ))}</tbody></table>
        )}
      </Card>
      {consents.length > active.length && (
        <Card title="Withdrawn consent (record no longer visible)">
          <ul className="flex flex-wrap gap-2 text-xs">{consents.filter((c) => c.status === "WITHDRAWN").map((c) => <li key={c.id}><Badge tone="red">{c.user.learnerNumber} - {c.withdrawnAt ? fmtDate(c.withdrawnAt) : ""}</Badge></li>)}</ul>
        </Card>
      )}
    </div>
  );
}
