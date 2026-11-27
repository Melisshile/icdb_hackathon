import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, PageHeader, Empty } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { fmtDateTime } from "@/lib/format";

export default async function Notifications() {
  const u = await requireUser();
  const rows = await prisma.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 50 });
  const unread = rows.filter((r) => !r.read).length;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Notifications" subtitle={`${unread} unread`} actions={unread > 0 ? <ActionButton url="/api/notifications" method="PATCH" className="btn-outline">Mark all read</ActionButton> : null} />
      <Card className="p-0 sm:p-0">
        {rows.length === 0 ? <div className="p-4"><Empty>No notifications.</Empty></div> : (
          <ul className="divide-y divide-slate-100">
            {rows.map((n) => (
              <li key={n.id} className={n.read ? "" : "bg-gold-300/15"}>
                <Link href={n.link ?? "#"} className="flex items-start gap-3 px-4 py-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-slate-300" : "bg-gold-500"}`} aria-hidden />
                  <span><span className="block text-sm text-navy-900">{n.message}</span><span className="text-xs text-slate-500">{fmtDateTime(n.createdAt)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
