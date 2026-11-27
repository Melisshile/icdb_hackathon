import { prisma } from "@/lib/db";
import { apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";

/** SEC-2: audit trail. Admin sees all; a learner sees events about their own record. */
export const GET = handle(async (req: Request) => {
  const u = await apiUser();
  const url = new URL(req.url);
  const take = Math.min(500, Number(url.searchParams.get("take") ?? 100));
  const where = u.role === "ADMIN" ? {} : { actorId: u.id };
  const rows = await prisma.auditLog.findMany({ where, orderBy: { seq: "desc" }, take, include: { actor: { select: { name: true, role: true } } } });
  return ok({ count: rows.length, rows });
});
