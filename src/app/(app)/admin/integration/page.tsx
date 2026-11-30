import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, PageHeader, Stat, Badge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { OtpProofForm } from "@/components/OtpProofForm";
import { fmtDateTime } from "@/lib/format";
import { BNL_PARTNER_ID } from "@/lib/constants";
import { otpProviderConfigured } from "@/lib/messaging/send-otp";
import { RegisterLookup } from "@/components/RegisterLookup";
import { registerConfig } from "@/lib/integrations/cidb-register";

function pretty(s: string) {
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}

export default async function Integration() {
  await requireUser(["ADMIN"]);
  const [events, records, consented, failed, failedRegister, failedOtp, queued, proven] = await Promise.all([
    prisma.integrationEvent.findMany({ orderBy: { createdAt: "desc" }, take: 25, include: { user: { select: { id: true, name: true, learnerNumber: true } } } }),
    prisma.bnlMockRecord.count(),
    prisma.consent.findMany({ where: { partnerId: BNL_PARTNER_ID, status: "GIVEN" }, include: { user: { select: { id: true, name: true, learnerNumber: true } } }, take: 50 }),
    // Only CBE BNL calls count here. cidb register look-ups and code deliveries have their own counters.
    prisma.integrationEvent.count({ where: { system: "CBE_BNL", status: "FAILED" } }),
    prisma.integrationEvent.count({ where: { system: "CIDB_RCD", status: "FAILED" } }),
    prisma.integrationEvent.count({ where: { system: "OTP", status: "FAILED" } }),
    prisma.outboxMessage.findMany({ where: { system: "CBE_BNL" }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.integrationEvent.findFirst({ where: { system: "OTP", operation: "PROVEN", status: "ACCEPTED" }, orderBy: { createdAt: "desc" } }),
  ]);
  const contractors = await prisma.contractor.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, crsNumber: true, cidbGrade: true, registerStatus: true, registerDesignation: true, registerSource: true, registerCheckedAt: true, potentiallyEmerging: true } });
  const registerLive = !!registerConfig().base;
  const external = !!process.env.BNL_API_URL;
  return (
    <div className="space-y-4">
      <PageHeader title="CBE Built Environment National Logbook" subtitle="INT-1: verified learner summaries pushed to the CBE BNL with consent. Data-minimised payload, API-key protected." actions={<Link href="/docs/api" className="btn-outline">API docs</Link>} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="Endpoint" value={external ? "External" : "Built-in mock"} hint={external ? "BNL_API_URL is set" : "/api/mock/bnl/v1"} />
        <Stat label="Learners consented" value={consented.length} tone="green" />
        <Stat label="Records held by BNL" value={records} tone="gold" />
        <Stat label="Failed BNL calls" value={failed} tone={failed ? "red" : "green"} hint="CBE BNL only" />
      </div>
      <p className="text-xs text-slate-600">Other systems: cidb register look-ups failed {failedRegister} - code deliveries failed {failedOtp}.</p>
      <Card title="Consented learners">
        <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {consented.map((c) => <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"><Link className="truncate font-semibold hover:underline" href={`/learners/${c.userId}`}>{c.user.name}</Link><ActionButton url="/api/integration/bnl/sync" body={{ learnerId: c.userId }} className="btn-outline px-2 py-1 text-xs" done="Synced">Sync</ActionButton></li>)}
        </ul>
      </Card>
      <Card title="cidb Register of Contractors (iTender API)">
        <p className="mb-3 text-sm text-slate-600">{registerLive ? "Live: CIDB_REGISTER_API_URL is set. Results are cached and only public register facts are kept; banking and contact details from the API are dropped." : "Offline sample: set CIDB_REGISTER_API_URL to use the live cidb register."}</p>
        <RegisterLookup />
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {contractors.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0"><b className="text-navy-900">{c.name}</b> <span className="font-mono text-xs text-slate-500">CRS {c.crsNumber}</span><span className="block text-xs text-slate-500">{c.registerCheckedAt ? `${c.registerStatus ?? ""}${c.registerDesignation ? ` - ${c.registerDesignation}` : ""} - checked ${fmtDateTime(c.registerCheckedAt)} (${c.registerSource})` : `Grade on file ${c.cidbGrade} - not checked yet`}</span></span>
              <ActionButton url="/api/integration/cidb/verify" body={{ contractorId: c.id }} className="btn-outline px-2 py-1 text-xs" done="Checked" busyLabel="Checking...">Check register</ActionButton>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Real message delivery">
        <p className="mb-3 text-sm text-slate-600">{proven ? `A real code was received and entered on ${fmtDateTime(proven.createdAt)}. The code and the contact are not stored on this row.` : "No real phone or email has confirmed a code yet. Demo contacts that show the code on screen do not count."}</p>
        <OtpProofForm phone={otpProviderConfigured("phone")} email={otpProviderConfigured("email")} />
      </Card>
      <Card title="Queued retries">
        <div className="mb-3"><ActionButton url="/api/cron/outbox" className="btn-outline" done="Queue checked">Send queued calls now</ActionButton></div>
        {queued.length === 0 ? <p className="text-sm text-slate-500">Nothing is waiting. A failed partner call is kept here and sent again.</p> : (
          <ul className="space-y-2 text-sm">
            {queued.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2">
                <span><Badge tone={q.status === "SENT" ? "green" : q.status === "FAILED" ? "red" : "slate"}>{q.status}</Badge> <b className="ml-1">{q.operation}</b> <span className="text-slate-500">attempt {q.attempts}</span></span>
                <span className="text-xs text-slate-500">HTTP {q.lastStatus ?? "-"} · next {fmtDateTime(q.nextAttemptAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Recent API calls">
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={e.id}>
              <details className="rounded-xl border border-slate-200">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span><Badge tone={e.status === "ACCEPTED" ? "green" : e.status === "FAILED" ? "red" : "slate"}>{e.status}</Badge> <b className="ml-1">{e.operation}</b> {e.user?.name ?? "Delivery"} <span className="font-mono text-xs text-slate-500">{e.user?.learnerNumber ?? ""}</span></span>
                  <span className="text-xs text-slate-500">HTTP {e.httpStatus ?? "-"} - {fmtDateTime(e.createdAt)} {e.reference && <span className="font-mono">{e.reference}</span>}</span>
                </summary>
                <div className="grid gap-2 border-t border-slate-100 p-3 md:grid-cols-2">
                  <div><div className="mb-1 text-xs font-bold text-slate-500 uppercase">Request (what left the LMS)</div><pre className="max-h-64 overflow-auto rounded-lg bg-navy-950 p-2 text-[11px] text-emerald-200">{pretty(e.request)}</pre></div>
                  <div><div className="mb-1 text-xs font-bold text-slate-500 uppercase">Response</div><pre className="max-h-64 overflow-auto rounded-lg bg-navy-950 p-2 text-[11px] text-sky-200">{pretty(e.response)}</pre></div>
                </div>
              </details>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">Payload never contains name, ID number or contact details. Withdrawing consent sends a DELETE to the BNL.</p>
      </Card>
    </div>
  );
}
