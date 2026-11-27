import { prisma } from "@/lib/db";
import { apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";

export const GET = handle(async () => {
  const u = await apiUser();
  const rows = await prisma.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return ok({ unread: rows.filter((r) => !r.read).length, rows });
});

export const PATCH = handle(async () => {
  const u = await apiUser();
  await prisma.notification.updateMany({ where: { userId: u.id, read: false }, data: { read: true } });
  return ok({ ok: true });
});
