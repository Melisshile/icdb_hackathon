import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { matchVacancy } from "@/lib/matching";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

type Ctx = { params: Promise<{ id: string }> };

/** JOB-4: learner expresses interest (this is when the contractor first sees who they are - JOB-5). */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const u = await apiUser(["LEARNER"]);
  const { id } = await ctx.params;
  const v = await prisma.vacancy.findUnique({ where: { id }, include: { contractor: { include: { users: true } } } });
  if (!v || v.status !== "OPEN") throw new ApiError(404, "Vacancy not found or closed.");
  if (!matchVacancy(v, u).ok) throw new ApiError(403, "This vacancy is targeted at a different profile.");
  const b = await readJson<{ message?: string }>(req).catch(() => ({ message: "" }));
  const interest = await prisma.interest.upsert({ where: { vacancyId_learnerId: { vacancyId: id, learnerId: u.id } }, create: { vacancyId: id, learnerId: u.id, message: str(b.message, "Message", { required: false, max: 300 }) }, update: {} });
  await audit(prisma, { actorId: u.id, action: "INTEREST_EXPRESSED", entityType: "Vacancy", entityId: id, detail: { title: v.title, shared: "name, learner number, discipline, level, verified hours" } });
  for (const cu of v.contractor.users) await notify(prisma, cu.id, `${u.name} is interested in "${v.title}"`, "/contractor/vacancies");
  return ok({ interest }, 201);
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const u = await apiUser(["LEARNER"]);
  const { id } = await ctx.params;
  await prisma.interest.deleteMany({ where: { vacancyId: id, learnerId: u.id } });
  await audit(prisma, { actorId: u.id, action: "INTEREST_WITHDRAWN", entityType: "Vacancy", entityId: id, detail: {} });
  return ok({ ok: true });
});
