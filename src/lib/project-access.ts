import { prisma } from "./db";
import { ApiError, type SessionUser } from "./auth";

export async function assertProjectAccess(u: SessionUser, projectId: string) {
  const p = await prisma.project.findUnique({ where: { id: projectId } });
  if (!p) throw new ApiError(404, "Project not found.");
  if (u.role === "ADMIN") return p;
  if (u.role === "CONTRACTOR" && u.contractorId === p.contractorId) return p;
  throw new ApiError(403, "You can only see your own contracts.");
}

export async function tasksByLearner(projectId: string) {
  const entries = await prisma.logbookEntry.findMany({ where: { projectId, status: { in: ["APPROVED", "PENDING"] } }, orderBy: { date: "asc" } });
  const m = new Map<string, { activity: string; status: "Completed" | "In progress" }[]>();
  for (const e of entries) {
    const arr = m.get(e.learnerId) ?? [];
    if (arr.some((a) => a.activity === e.activity)) continue;
    arr.push({ activity: e.activity, status: e.status === "APPROVED" ? "Completed" : "In progress" });
    m.set(e.learnerId, arr.slice(-6));
  }
  return m;
}
