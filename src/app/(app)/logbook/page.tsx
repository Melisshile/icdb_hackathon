import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EntryStatusBadge, PageHeader, Empty } from "@/components/ui";
import { fmtDate, hours } from "@/lib/format";
import { ENTRY_STATUS, ENTRY_STATUS_LABEL } from "@/lib/constants";
import { Camera, Plus, WifiOff } from "lucide-react";

export default async function Logbook({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const u = await requireUser(["LEARNER"]);
  const { status } = await searchParams;
  const entries = await prisma.logbookEntry.findMany({
    where: { learnerId: u.id, ...(status && (ENTRY_STATUS as readonly string[]).includes(status) ? { status } : {}) },
    orderBy: { date: "desc" },
    include: { evidence: { select: { id: true } }, signOffs: { orderBy: { createdAt: "desc" }, take: 1, include: { mentor: { select: { name: true } } } } },
  });
  const total = entries.reduce((a, e) => a + e.hours, 0);
  return (
    <div>
      <PageHeader title="My logbook" subtitle={`${u.template?.name ?? ""} - ${entries.length} entries, ${hours(total)}`} actions={<Link href="/logbook/new" className="btn-primary"><Plus size={18} /> New entry</Link>} />
      <div className="no-print mb-3 flex gap-2 overflow-x-auto pb-1">
        <Link href="/logbook" className={`chip shrink-0 px-3 py-1.5 ${!status ? "bg-navy-900 text-white" : "bg-white text-slate-700"}`}>All</Link>
        {ENTRY_STATUS.map((s) => (
          <Link key={s} href={`/logbook?status=${s}`} className={`chip shrink-0 px-3 py-1.5 ${status === s ? "bg-navy-900 text-white" : "bg-white text-slate-700"}`}>{ENTRY_STATUS_LABEL[s]}</Link>
        ))}
      </div>
      <Card className="p-0 sm:p-0">
        {entries.length === 0 ? (
          <div className="p-4"><Empty>No entries here yet.</Empty></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {entries.map((e) => (
              <li key={e.id}>
                <Link href={`/logbook/${e.id}`} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50">
                  <div className="w-12 shrink-0 text-center">
                    <div className="text-lg leading-none font-bold text-navy-900">{e.date.getDate()}</div>
                    <div className="text-[11px] text-slate-500 uppercase">{fmtDate(e.date).split(" ")[1]}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-navy-900">{e.activity}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span>{e.outcomeCode}</span><span>{hours(e.hours)}</span>
                      {e.evidence.length > 0 && <span className="inline-flex items-center gap-0.5"><Camera size={12} /> {e.evidence.length}</span>}
                      {e.capturedOffline && <span className="inline-flex items-center gap-0.5"><WifiOff size={12} /> offline</span>}
                      {e.signOffs[0] && <span>by {e.signOffs[0].mentor.name}</span>}
                    </div>
                  </div>
                  <EntryStatusBadge status={e.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
