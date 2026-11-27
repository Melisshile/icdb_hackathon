import { prisma } from "./db";
import type { SessionUser } from "./auth";

/** SEC-1 / DASH-5: who may see which learner record. */
export async function canViewLearner(user: SessionUser, learnerId: string, purpose: "profile" | "evidence" = "profile"): Promise<boolean> {
  if (user.role === "ADMIN") return true;
  if (user.role === "LEARNER") return user.id === learnerId;
  const learner = await prisma.user.findUnique({ where: { id: learnerId }, select: { mentorId: true, role: true } });
  if (!learner || learner.role !== "LEARNER") return false;
  if (user.role === "MENTOR") return learner.mentorId === user.id;
  if (user.role === "PARTNER" && user.partnerId) {
    const c = await prisma.consent.findUnique({ where: { userId_partnerId: { userId: learnerId, partnerId: user.partnerId } } });
    return c?.status === "GIVEN";
  }
  if (user.role === "CONTRACTOR" && user.contractorId) {
    if (purpose === "evidence") return false; // contractors see progress, not evidence files
    const placed = await prisma.placement.count({ where: { learnerId, project: { contractorId: user.contractorId } } });
    if (placed > 0) return true;
    const interested = await prisma.interest.count({ where: { learnerId, vacancy: { contractorId: user.contractorId } } });
    return interested > 0; // JOB-5: learner chose to express interest in this contractor's vacancy
  }
  return false;
}

/** Learner ids the current user may list (used by dashboards and exports). */
export async function visibleLearnerIds(user: SessionUser): Promise<string[] | "ALL"> {
  if (user.role === "ADMIN") return "ALL";
  if (user.role === "LEARNER") return [user.id];
  if (user.role === "MENTOR") return (await prisma.user.findMany({ where: { mentorId: user.id }, select: { id: true } })).map((u) => u.id);
  if (user.role === "PARTNER" && user.partnerId)
    return (await prisma.consent.findMany({ where: { partnerId: user.partnerId, status: "GIVEN" }, select: { userId: true } })).map((c) => c.userId);
  if (user.role === "CONTRACTOR" && user.contractorId)
    return [...new Set((await prisma.placement.findMany({ where: { project: { contractorId: user.contractorId } }, select: { learnerId: true } })).map((p) => p.learnerId))];
  return [];
}
