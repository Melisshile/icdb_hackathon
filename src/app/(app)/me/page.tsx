import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { learnerProgress } from "@/lib/progress";
import { Card, PageHeader, Badge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { EvaluationView } from "@/components/EvaluationView";
import { fmtDate, fmtDateTime, hours } from "@/lib/format";
import { LEARNER_TYPE_LABEL, type LearnerType, NOTIONAL_COST, PROVINCES } from "@/lib/constants";
import { CorrectDetails } from "@/components/CorrectDetails";
import { FileDown, FileJson, QrCode } from "lucide-react";
import { REGISTRATION_CHECKLISTS } from "@/lib/official-logbooks";

export default async function Me() {
  const u = await requireUser(["LEARNER"]);
  const [prog, exports, placements, evals, counts] = await Promise.all([
    learnerProgress(u.id),
    prisma.poeExport.findMany({ where: { learnerId: u.id }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.placement.findMany({ where: { learnerId: u.id }, include: { project: { include: { contractor: true } }, supervisor: true } }),
    prisma.siteEvaluation.findMany({ where: { learnerId: u.id }, include: { supervisor: true }, orderBy: { date: "desc" } }),
    Promise.all([prisma.logbookEntry.count({ where: { learnerId: u.id } }), prisma.consent.count({ where: { userId: u.id } }), prisma.auditLog.count({ where: { OR: [{ actorId: u.id }, { entityId: u.id }] } })]),
  ]);
  const p = prog!;
  const rows: [string, string | null | undefined][] = [
    ["Learner number", u.learnerNumber],
    ["Learner type", LEARNER_TYPE_LABEL[u.learnerType as LearnerType]],
    ["Discipline", u.discipline],
    ["Level", u.level],
    ["Qualification", u.qualification],
    ["Province / municipality", [u.province, u.municipality].filter(Boolean).join(" - ")],
    ["Institution", u.institution?.name ?? u.institutionName],
    ["Professional body", u.professionalBody?.name],
    ["Mentor", u.mentor ? `${u.mentor.name} ${u.mentor.title ?? ""}` : null],
    ["SA ID (masked)", u.idNumberMasked ?? "Not given"],
    ["cidb eligibility (REG-5)", u.eligibilityStatus === "VERIFIED" ? "Registered with cidb" : "Pending"],
    ["Contact", [u.phone, u.email].filter(Boolean).join(" - ")],
    ["Registered", `${fmtDate(u.createdAt)} (${u.registeredVia.toLowerCase()})${u.registrationMs ? ` in ${Math.round(u.registrationMs / 1000)} s` : ""}`],
  ];
  return (
    <div className="space-y-4">
      <PageHeader title={u.name} subtitle="My profile, Portfolio of Evidence and agreements" />

      <Card title={<span id="poe" className="inline-flex items-center gap-2"><QrCode size={18} /> Portfolio of Evidence (LOG-5)</span>}>
        <p className="text-sm text-slate-600">One file with every <b>verified</b> entry ({hours(p.verified)} of {p.required} h), the sign-off seals and a QR code anyone can scan to check it is genuine. Accepted by {u.professionalBody?.code ?? u.institution?.code ?? "your council or institution"}.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn-primary" href="/api/poe?format=pdf"><FileDown size={18} /> Download PoE (PDF)</a>
          <a className="btn-outline" href="/api/poe?format=json"><FileJson size={18} /> Machine-readable (JSON)</a>
        </div>
        {exports.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {exports.map((x) => (
              <li key={x.id} className="flex flex-wrap justify-between gap-2 py-1.5"><span>{fmtDateTime(x.createdAt)} - {x.format.toUpperCase()} - {x.entryCount} entries, {hours(x.hours)}</span><Link className="font-mono text-xs font-semibold text-emerald-700 hover:underline" href={`/verify/${x.verifyCode}`}>{x.verifyCode}</Link></li>
            ))}
          </ul>
        )}
      </Card>

      {u.template && REGISTRATION_CHECKLISTS[u.template.code] && (
        <Card title={<span id="registration-pack">What your {u.template.code.startsWith("NDIP") ? "logbook" : "registration"} pack needs</span>}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            {REGISTRATION_CHECKLISTS[u.template.code]!.items.map((it) => <li key={it}>{it}</li>)}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Source: {REGISTRATION_CHECKLISTS[u.template.code]!.source}. Confirm current requirements with the council before you submit.</p>
        </Card>
      )}

      <Card title={<span id="a4">Placements & Form A4 Supervisor Agreement</span>}>
        {placements.length === 0 ? <p className="text-sm text-slate-500">You are not placed on a BUILD project yet. Check <Link href="/jobs" className="font-semibold underline">Opportunities</Link>.</p> : (
          <ul className="space-y-3">
            {placements.map((pl) => (
              <li key={pl.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                <div className="font-bold text-navy-900">{pl.project.name}</div>
                <div className="text-slate-600">{pl.project.contractor.name} - {NOTIONAL_COST[pl.category]?.label} - {pl.trade} - from {fmtDate(pl.startDate)} ({pl.months} months)</div>
                <div className="mt-1 text-slate-600">Supervisor: {pl.supervisor?.name ?? "not assigned"}</div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {pl.a4SupervisorSignedAt ? <Badge tone="green">Supervisor signed {fmtDate(pl.a4SupervisorSignedAt)}</Badge> : <Badge tone="amber">Supervisor to sign</Badge>}
                  {pl.a4LearnerSignedAt ? <Badge tone="green">You signed {fmtDate(pl.a4LearnerSignedAt)}</Badge> : <ActionButton url={`/api/placements/${pl.id}/a4`} className="btn-gold" confirm="I have read and accept the Learner responsibilities in Form A4.">Sign Form A4</ActionButton>}
                  <Link className="btn-outline" href={`/forms/a4/${pl.id}`}>View Form A4</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={<span id="site-logbook">cidb Learner Site Logbook evaluations</span>}>
        {evals.length === 0 ? <p className="text-sm text-slate-500">No site evaluations yet.</p> : (
          <div className="space-y-2">
            {evals.map((ev) => (
              <EvaluationView key={ev.id} ev={ev}>
                {!ev.learnerAcknowledgedAt && <div className="mt-2"><ActionButton url={`/api/evaluations/${ev.id}/ack`} className="btn-gold">Sign as learner</ActionButton></div>}
              </EvaluationView>
            ))}
          </div>
        )}
      </Card>

      <Card title="My details">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {rows.map(([k, v]) => <div key={k}><dt className="text-xs font-semibold text-slate-500 uppercase">{k}</dt><dd className="text-navy-900">{v || "-"}</dd></div>)}
        </dl>
      </Card>

      <Card title="Correct my record">
        <p className="mb-3 text-sm text-slate-600">A correction is saved on this page. It does not wait for an administrator.</p>
        <CorrectDetails firstName={u.firstName ?? ""} surname={u.surname ?? ""} province={u.province ?? "Gauteng"} municipality={u.municipality ?? ""} gender={u.gender ?? ""} provinces={[...PROVINCES]} />
      </Card>

      <Card title="Data we hold about you (POPIA)">
        <p className="text-sm text-slate-600">{counts[0]} logbook entries, {p.evidence} evidence files, {counts[1]} consent records and {counts[2]} audit events. Your ID number is never stored - only a one-way hash and a masked copy. Erasure removes your name, contact details, ID code and uploaded files, and signs you out. Verified hours stay against the learner number so a contract count is not rewritten.</p>
        <div className="mt-3 flex flex-wrap gap-2"><a className="btn-outline" href="/api/me">Download my data (JSON)</a><Link className="btn-outline" href="/consent">Manage sharing</Link><Link className="btn-outline" href="/privacy">Privacy notice</Link><ActionButton url="/api/me/deletion-request" className="btn-outline" confirm="Erase your name, contact details, ID code and uploaded files, and sign you out? Verified hours stay on the learner number." done="Your identity has been erased." redirect="/">Erase my identity</ActionButton></div>
      </Card>
    </div>
  );
}
