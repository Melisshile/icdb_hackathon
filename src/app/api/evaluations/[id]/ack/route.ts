import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

/** The learner signs the evaluation (the logbook has Site Supervisor + Learner signature blocks). */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const u = await apiUser(["LEARNER"]);
  const { id } = await ctx.params;
  const ev = await prisma.siteEvaluation.findUnique({ where: { id } });
  if (!ev || ev.learnerId !== u.id) throw new ApiError(404, "Evaluation not found.");
  const updated = await prisma.siteEvaluation.update({ where: { id }, data: { learnerAcknowledgedAt: ev.learnerAcknowledgedAt ?? new Date() } });
  await audit(prisma, { actorId: u.id, action: "SITE_EVALUATION_ACKNOWLEDGED", entityType: "SiteEvaluation", entityId: id, detail: { section: ev.sectionCode } });
  return ok({ evaluation: updated });
});
