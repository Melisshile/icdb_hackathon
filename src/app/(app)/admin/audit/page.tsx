import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifyAuditChain } from "@/lib/audit";
import { Card, PageHeader, Badge } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { ShieldCheck, ShieldAlert } from "lucide-react";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  await requireUser(["ADMIN"]);
  const { action } = await searchParams;
  const [chain, rows, actions] = await Promise.all([
    verifyAuditChain(),
    prisma.auditLog.findMany({ where: action ? { action } : {}, orderBy: { seq: "desc" }, take: 150, include: { actor: { select: { name: true, role: true } } } }),
    prisma.auditLog.groupBy({ by: ["action"], _count: true, orderBy: { action: "asc" } }),
  ]);
  return (
    <div className="space-y-4">
      <PageHeader title="Audit trail" subtitle="SEC-4: every sign-off, consent change, export and data view, hash-chained so edits are detectable." />
      <Card className={chain.ok ? "border-emerald-300" : "border-red-300"}>
        <div className="flex items-center gap-3">
          {chain.ok ? <ShieldCheck className="text-emerald-600" size={32} /> : <ShieldAlert className="text-red-600" size={32} />}
          <div className="min-w-0"><div className="font-bold text-navy-900">{chain.ok ? `Chain intact - ${chain.count} events verified` : `Chain BROKEN at event #${chain.brokenAt}`}</div>{chain.ok && <div className="truncate font-mono text-xs text-slate-500">head {chain.head}</div>}</div>
        </div>
      </Card>
      <form className="no-print flex flex-wrap items-end gap-2" action="/admin/audit">
        <label className="text-xs font-semibold text-slate-600">Action<select name="action" defaultValue={action ?? ""} className="input mt-0.5 py-1.5 text-sm"><option value="">All actions</option>{actions.map((a) => <option key={a.action} value={a.action}>{a.action} ({a._count})</option>)}</select></label>
        <button className="btn-primary">Filter</button>
      </form>
      <div className="card overflow-x-auto p-0" tabIndex={0} role="region" aria-label="Audit trail table (scrolls sideways)">
        <table className="tbl text-xs"><thead><tr><th>#</th><th>When (SAST)</th><th>Actor</th><th>Action</th><th>Entity</th><th>Detail</th><th>Hash</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td>{r.seq}</td><td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</td><td>{r.actor ? <>{r.actor.name} <Badge>{r.actor.role.toLowerCase()}</Badge></> : "system"}</td><td className="font-semibold">{r.action}</td><td>{r.entityType}</td><td className="max-w-72 truncate font-mono" title={r.detail}>{r.detail}</td><td className="font-mono text-slate-500" title={r.hash}>{r.hash.slice(0, 10)}</td></tr>
          ))}</tbody></table>
      </div>
    </div>
  );
}
