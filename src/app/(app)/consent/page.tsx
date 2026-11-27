import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, PageHeader, Badge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { fmtDateTime } from "@/lib/format";
import { BNL_PARTNER_ID } from "@/lib/constants";
import { ShieldCheck } from "lucide-react";

export default async function ConsentPage() {
  const u = await requireUser(["LEARNER"]);
  const [partners, consents, events] = await Promise.all([
    prisma.partner.findMany({ where: { type: { not: "CIDB" } }, orderBy: { name: "asc" } }),
    prisma.consent.findMany({ where: { userId: u.id } }),
    prisma.integrationEvent.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const order = (id: string) => (id === BNL_PARTNER_ID ? 0 : 1);
  return (
    <div className="space-y-4">
      <PageHeader title="Sharing & consent" subtitle="You decide who sees your record. Change it any time - every change gets a receipt (POPIA)." />
      <ul className="space-y-3">
        {[...partners].sort((a, b) => order(a.id) - order(b.id)).map((p) => {
          const c = consents.find((x) => x.partnerId === p.id);
          const on = c?.status === "GIVEN";
          return (
            <li key={p.id}>
              <Card className={on ? "border-emerald-300" : ""}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold text-navy-900">{p.name}</h2>
                    <p className="text-sm text-slate-600"><b>What they get:</b> {p.sharedData}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {on ? <Badge tone="green">Sharing</Badge> : c?.status === "WITHDRAWN" ? <Badge tone="red">Withdrawn</Badge> : c?.status === "DECLINED" ? <Badge>Declined</Badge> : <Badge>Not asked yet</Badge>}
                      {c?.givenAt && <span>Given {fmtDateTime(c.givenAt)}</span>}
                      {c?.withdrawnAt && <span>Withdrawn {fmtDateTime(c.withdrawnAt)}</span>}
                      {c && <span className="font-mono">Receipt {c.receiptNo}</span>}
                    </div>
                  </div>
                  {on ? (
                    <ActionButton url="/api/consents" body={{ partnerId: p.id, decision: "WITHDRAWN" }} className="btn-outline" confirm={`Stop sharing with ${p.code}?${p.id === BNL_PARTNER_ID ? " Your record will be withdrawn from the CBE BNL." : ""}`}>Withdraw</ActionButton>
                  ) : (
                    <ActionButton url="/api/consents" body={{ partnerId: p.id, decision: "GIVEN" }} className="btn-success">Allow</ActionButton>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <Card title={<span className="inline-flex items-center gap-2"><ShieldCheck size={18} /> CBE Built Environment National Logbook - sync history</span>}>
        {events.length === 0 ? <p className="text-sm text-slate-500">Nothing has been sent to the CBE. Allow BNL sharing above to push your verified summary.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><Badge tone={e.status === "ACCEPTED" ? "green" : e.status === "FAILED" ? "red" : "slate"}>{e.status}</Badge> <span className="ml-1">{e.operation === "WITHDRAW_LEARNER" ? "Withdrawn from BNL" : "Verified summary sent"}</span></span>
                <span className="text-xs text-slate-500">{fmtDateTime(e.createdAt)} {e.reference && <span className="font-mono">- {e.reference}</span>}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-slate-500">Only your learner number, category, discipline and verified hours are sent. Never your name, ID number or contact details.</p>
      </Card>
    </div>
  );
}
