import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, PageHeader, Badge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { fmtDateTime } from "@/lib/format";
import { BNL_PARTNER_ID } from "@/lib/constants";
import { ShieldCheck } from "lucide-react";
import { cookies } from "next/headers";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { copyFor, readLocale } from "@/i18n/messages";

export default async function ConsentPage() {
  const u = await requireUser(["LEARNER"]);
  const [partners, consents, events] = await Promise.all([
    prisma.partner.findMany({ where: { type: { not: "CIDB" } }, orderBy: { name: "asc" } }),
    prisma.consent.findMany({ where: { userId: u.id } }),
    prisma.integrationEvent.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const order = (id: string) => (id === BNL_PARTNER_ID ? 0 : 1);
  const locale = readLocale((await cookies()).get("cidb_lang")?.value);
  const t = copyFor(locale);
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><LanguageSwitcher locale={locale} /></div>
      <PageHeader title={t.consentTitle} subtitle={t.consentSubtitle} />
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
                    <p className="text-sm text-slate-600"><b>{t.whatTheyGet}:</b> {p.sharedData}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {on ? <Badge tone="green">{t.sharing}</Badge> : c?.status === "WITHDRAWN" ? <Badge tone="red">{t.withdrawn}</Badge> : c?.status === "DECLINED" ? <Badge>{t.declined}</Badge> : <Badge>{t.notAsked}</Badge>}
                      {c?.givenAt && <span>Given {fmtDateTime(c.givenAt)}</span>}
                      {c?.withdrawnAt && <span>Withdrawn {fmtDateTime(c.withdrawnAt)}</span>}
                      {c && <span className="font-mono">Receipt {c.receiptNo}</span>}
                    </div>
                  </div>
                  {on ? (
                    <ActionButton url="/api/consents" body={{ partnerId: p.id, decision: "WITHDRAWN" }} className="btn-outline" confirm={`Stop sharing with ${p.code}?${p.id === BNL_PARTNER_ID ? " Your record will be withdrawn from the CBE BNL." : ""}`}>{t.withdraw}</ActionButton>
                  ) : (
                    <ActionButton url="/api/consents" body={{ partnerId: p.id, decision: "GIVEN" }} className="btn-success">{t.share}</ActionButton>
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
