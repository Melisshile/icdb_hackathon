import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canViewLearner } from "@/lib/access";
import { progressFrom } from "@/lib/progress";
import { audit } from "@/lib/audit";
import { Card, PageHeader, Progress, Ring, EntryStatusBadge, Badge } from "@/components/ui";
import { EvaluationView } from "@/components/EvaluationView";
import { ActionButton } from "@/components/ActionButton";
import { fmtDate, hours } from "@/lib/format";
import { LEARNER_TYPE_LABEL, type LearnerType, NOTIONAL_COST, ROLE_HOME, type Role } from "@/lib/constants";
import { Camera, Lock } from "lucide-react";

export default async function LearnerProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ evaluated?: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const { evaluated } = await searchParams;
  if (!(await canViewLearner(u, id))) notFound();
  const canEvidence = await canViewLearner(u, id, "evidence");
  const l = await prisma.user.findUnique({
    where: { id },
    include: {
      template: true, mentor: true, institution: true, professionalBody: true,
      entries: { orderBy: { date: "desc" }, include: { evidence: { select: { id: true } }, signOffs: { orderBy: { createdAt: "desc" }, take: 1 } } },
      placements: { include: { project: { include: { contractor: true } }, supervisor: true } },
      evaluationsReceived: { include: { supervisor: true }, orderBy: { date: "desc" } },
      consents: { include: { partner: true } },
    },
  });
  if (!l || l.role !== "LEARNER") notFound();
  if (u.role === "PARTNER" || u.role === "CONTRACTOR") await audit(prisma, { actorId: u.id, action: "LEARNER_RECORD_VIEWED", entityType: "User", entityId: l.id, detail: { by: u.role, partner: u.partnerId ?? u.contractorId } });
  const p = progressFrom(l);
  const ownPlacements = u.role === "CONTRACTOR" ? l.placements.filter((pl) => pl.project.contractorId === u.contractorId) : l.placements;
  const interestOnly = u.role === "CONTRACTOR" && ownPlacements.length === 0;
  const ownProjectIds = new Set(ownPlacements.map((pl) => pl.projectId));
  const visibleEntries = u.role === "CONTRACTOR" ? l.entries.filter((e) => e.projectId != null && ownProjectIds.has(e.projectId)) : l.entries;
  const showContact = u.role === "ADMIN" || u.role === "MENTOR";
  const showSensitive = u.role === "ADMIN" || u.role === "MENTOR";
  if (interestOnly) {
    return (
      <div className="space-y-4">
        <PageHeader back="/contractor/learners" title={l.name} subtitle={`${l.learnerNumber} - ${l.discipline ?? ""} - ${l.level ?? ""}`} />
        <Card title="Shared because this learner expressed interest">
          <dl className="space-y-1.5 text-sm">
            <div><dt className="inline text-slate-500">Learner number: </dt><dd className="inline">{l.learnerNumber}</dd></div>
            <div><dt className="inline text-slate-500">Discipline: </dt><dd className="inline">{l.discipline ?? "-"}</dd></div>
            <div><dt className="inline text-slate-500">Level: </dt><dd className="inline">{l.level ?? "-"}</dd></div>
            <div><dt className="inline text-slate-500">Verified hours: </dt><dd className="inline">{hours(p.verified)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">Contact details, logbook activities, evidence and other contractors&apos; sites stay hidden until the learner is placed on one of your contracts.</p>
        </Card>
      </div>
    );
  }
  const back = u.role === "MENTOR" ? "/mentor/learners" : u.role === "ADMIN" ? "/admin/learners" : u.role === "CONTRACTOR" ? "/contractor/learners" : ROLE_HOME[u.role as Role];
  return (
    <div className="space-y-4">
      <PageHeader back={back} title={l.name} subtitle={`${l.learnerNumber} - ${LEARNER_TYPE_LABEL[l.learnerType as LearnerType]} - ${l.discipline} - ${l.level}`}
        actions={<div className="flex flex-wrap gap-2">
          {u.role === "MENTOR" && l.templateId === "t-cidb-bld" && <Link href={`/mentor/evaluate/${l.id}`} className="btn-primary">Site logbook evaluation</Link>}
          {(u.role === "PARTNER" || u.role === "ADMIN" || u.role === "MENTOR") && <a className="btn-outline" href={`/api/poe?learnerId=${l.id}&format=pdf`}>Verified PoE (PDF)</a>}
          {u.role === "ADMIN" && <ActionButton url="/api/integration/bnl/sync" body={{ learnerId: l.id }} className="btn-gold" done="Sent to CBE BNL">Sync to CBE BNL</ActionButton>}
        </div>} />
      {evaluated && <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">Section {evaluated} evaluation signed. {l.firstName ?? l.name} has been asked to counter-sign.</div>}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <div className="flex items-center gap-4">
            <Ring value={p.hoursPct} label="Verified" />
            <div className="text-sm">
              <div className="font-bold text-navy-900">{hours(p.verified)} / {p.required} h</div>
              <div className="text-slate-600">{hours(p.pending)} pending - {p.evidence} evidence</div>
              <div className="mt-1 flex flex-wrap gap-1">{p.atRisk ? <Badge tone="red">At risk</Badge> : p.completed ? <Badge tone="green">Complete</Badge> : <Badge tone="navy">On track</Badge>}{l.eligibilityStatus === "VERIFIED" ? <Badge tone="green">cidb registered</Badge> : <Badge tone="amber">Eligibility pending</Badge>}</div>
            </div>
          </div>
          {p.flags.length > 0 && <ul className="mt-3 list-disc pl-5 text-xs text-orange-700">{p.flags.map((f) => <li key={f}>{f}</li>)}</ul>}
          <dl className="mt-4 space-y-1.5 text-sm">
            <div><dt className="inline text-slate-500">Template: </dt><dd className="inline">{l.template?.name}</dd></div>
            <div><dt className="inline text-slate-500">Mentor: </dt><dd className="inline">{l.mentor?.name} {l.mentor?.title}</dd></div>
            <div><dt className="inline text-slate-500">Province: </dt><dd className="inline">{l.province}{l.municipality ? `, ${l.municipality}` : ""}</dd></div>
            {(l.institution || l.institutionName) && <div><dt className="inline text-slate-500">Institution: </dt><dd className="inline">{l.institution?.name ?? l.institutionName}</dd></div>}
            {l.professionalBody && <div><dt className="inline text-slate-500">Council: </dt><dd className="inline">{l.professionalBody.name}</dd></div>}
            {showContact && <div><dt className="inline text-slate-500">Contact: </dt><dd className="inline">{[l.phone, l.email].filter(Boolean).join(" - ")}</dd></div>}
            {showSensitive && <div><dt className="inline text-slate-500">ID: </dt><dd className="inline font-mono">{l.idNumberMasked ?? "not given"}</dd></div>}
            {showSensitive && <div><dt className="inline text-slate-500">Registered: </dt><dd className="inline">{fmtDate(l.createdAt)} ({l.registeredVia.toLowerCase()})</dd></div>}
          </dl>
        </Card>
        <Card title="Competency coverage" className="lg:col-span-2">
          <ul className="space-y-2.5">
            {p.coverage.map((c) => (
              <li key={c.code}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate"><b>{c.code}</b> {c.title}</span><span className="shrink-0 text-slate-500">{Math.round(c.hours)}/{c.targetHours} h{c.activitiesRequired ? ` - ${c.activitiesDone}/${c.activitiesRequired} codes` : ""}</span></div><Progress value={c.pct} label={`${c.code} ${c.title}: ${Math.round(c.pct * 100)}% of target hours`} tone={c.pct >= 1 ? "green" : c.pct < 0.34 ? "amber" : "navy"} /></li>
            ))}
          </ul>
        </Card>
      </div>

      {ownPlacements.length > 0 && (
        <Card title="BUILD placements">
          <table className="tbl"><thead><tr><th>Project</th><th>Method / category</th><th>Trade</th><th>Supervisor</th><th>Form A4</th><th>Status</th></tr></thead>
            <tbody>{ownPlacements.map((pl) => (
              <tr key={pl.id}><td><Link className="font-semibold hover:underline" href={`/projects/${pl.projectId}`}>{pl.project.name}</Link><div className="text-xs text-slate-500">{pl.project.contractor.name}</div></td><td>{NOTIONAL_COST[pl.category]?.label}{pl.employed ? " (employed)" : ""}</td><td>{pl.trade}</td><td>{pl.supervisor?.name ?? "-"}</td><td>{pl.a4SupervisorSignedAt && pl.a4LearnerSignedAt ? <Badge tone="green">Signed</Badge> : <Badge tone="amber">Incomplete</Badge>}</td><td>{pl.status}</td></tr>
            ))}</tbody></table>
        </Card>
      )}

      {u.role !== "CONTRACTOR" && l.evaluationsReceived.length > 0 && (
        <Card title="cidb Learner Site Logbook evaluations"><div className="space-y-2">{l.evaluationsReceived.map((ev) => <EvaluationView key={ev.id} ev={ev} />)}</div></Card>
      )}

      <Card title={`Logbook (${visibleEntries.length})`} action={!canEvidence ? <span className="inline-flex items-center gap-1 text-xs text-slate-500"><Lock size={12} /> Evidence files hidden for your role</span> : null}>
        <table className="tbl"><thead><tr><th>Date</th><th>Activity</th><th>Outcome</th><th>Hours</th><th>Evidence</th><th>Status</th></tr></thead>
          <tbody>{visibleEntries.slice(0, 40).map((e) => (
            <tr key={e.id}><td className="whitespace-nowrap">{fmtDate(e.date)}</td><td>{u.role === "MENTOR" ? <Link className="hover:underline" href={`/mentor/entries/${e.id}`}>{e.activity}</Link> : e.activity}</td><td>{e.outcomeCode}</td><td>{e.hours}</td><td>{e.evidence.length ? <span className="inline-flex items-center gap-1"><Camera size={12} />{e.evidence.length}</span> : "-"}</td><td><EntryStatusBadge status={e.status} /></td></tr>
          ))}</tbody></table>
        {visibleEntries.length > 40 && <p className="mt-2 text-xs text-slate-500">Showing latest 40 of {visibleEntries.length}.</p>}
      </Card>

      {showSensitive && (
        <Card title="Consent register">
          <ul className="flex flex-wrap gap-2 text-xs">{l.consents.map((c) => <li key={c.id}><Badge tone={c.status === "GIVEN" ? "green" : c.status === "WITHDRAWN" ? "red" : "slate"}>{c.partner.code}: {c.status.toLowerCase()} ({c.receiptNo})</Badge></li>)}</ul>
        </Card>
      )}
    </div>
  );
}
