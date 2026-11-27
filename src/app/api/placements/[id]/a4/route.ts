import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

/** Form A4 Supervisor / Learner agreement: each party e-signs from their own account. */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const u = await apiUser(["LEARNER", "MENTOR"]);
  const { id } = await ctx.params;
  const p = await prisma.placement.findUnique({ where: { id } });
  if (!p) throw new ApiError(404, "Placement not found.");
  const now = new Date();
  if (u.role === "LEARNER") {
    if (p.learnerId !== u.id) throw new ApiError(403, "Not your placement.");
    await prisma.placement.update({ where: { id }, data: { a4LearnerSignedAt: p.a4LearnerSignedAt ?? now } });
  } else {
    if (p.supervisorId !== u.id) throw new ApiError(403, "You are not the supervisor on this placement.");
    await prisma.placement.update({ where: { id }, data: { a4SupervisorSignedAt: p.a4SupervisorSignedAt ?? now } });
  }
  await audit(prisma, { actorId: u.id, action: "FORM_A4_SIGNED", entityType: "Placement", entityId: id, detail: { as: u.role === "LEARNER" ? "Learner" : "Supervisor" } });
  return ok({ ok: true });
});
