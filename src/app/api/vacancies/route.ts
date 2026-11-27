import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { DISCIPLINES, LEVELS, PROVINCES, LEARNER_TYPES } from "@/lib/constants";
import { matchVacancy } from "@/lib/matching";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { vacancyListScope } from "@/lib/guards";
import { publicContractor } from "@/lib/public-view";

/** JOB-3: learners get only vacancies that match their profile. Contractors get their own. */
export const GET = handle(async (req: Request) => {
  const u = await apiUser(undefined, req);
  if (u.role === "LEARNER") {
    const all = await prisma.vacancy.findMany({ where: { status: "OPEN", closingDate: { gte: new Date() } }, include: { contractor: true, project: { select: { id: true, name: true, contractNumber: true, province: true, municipality: true } } }, orderBy: { closingDate: "asc" } });
    const matched = all.map((v) => ({ v, m: matchVacancy(v, u) })).filter((x) => x.m.ok);
    return ok({
      count: matched.length,
      hiddenNonMatching: all.length - matched.length,
      vacancies: matched.map(({ v, m }) => ({ ...v, contractor: publicContractor(v.contractor), matchReasons: m.reasons })),
    });
  }
  const scope = vacancyListScope(u.role);
  if (scope === "none") throw new ApiError(403, "Your role is not allowed to do this.");
  const where = scope === "own" ? { contractorId: u.contractorId ?? "-" } : {};
  const vacancies = await prisma.vacancy.findMany({ where, include: { interests: { include: { learner: { select: { id: true, name: true, learnerNumber: true, discipline: true, level: true, province: true } } } }, project: true }, orderBy: { createdAt: "desc" } });
  return ok({ count: vacancies.length, vacancies });
});

function list(v: unknown, allowed: readonly string[], field: string): string {
  const arr = Array.isArray(v) ? v.map(String) : [];
  for (const a of arr) if (!allowed.includes(a)) throw new ApiError(422, `${field}: '${a}' is not a valid option.`);
  return arr.join(",");
}

/** JOB-1 / JOB-2: contractor posts a vacancy with targeting rules. */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["CONTRACTOR", "ADMIN"]);
  const b = await readJson<Record<string, unknown>>(req);
  const contractorId = u.role === "CONTRACTOR" ? u.contractorId : str(b.contractorId, "Contractor");
  if (!contractorId) throw new ApiError(422, "Your account is not linked to a contractor.");
  const projectId = b.projectId ? str(b.projectId, "Project") : null;
  if (projectId) {
    const p = await prisma.project.findUnique({ where: { id: projectId } });
    if (!p || p.contractorId !== contractorId) throw new ApiError(422, "Choose one of your own projects.");
  }
  const discipline = str(b.discipline, "Discipline");
  const level = str(b.level, "Level");
  const province = str(b.province, "Province");
  if (!(DISCIPLINES as readonly string[]).includes(discipline) || !(LEVELS as readonly string[]).includes(level) || !(PROVINCES as readonly string[]).includes(province)) throw new ApiError(422, "Choose discipline, level and province from the lists.");
  const closing = new Date(str(b.closingDate, "Closing date"));
  if (isNaN(closing.getTime()) || closing < new Date()) throw new ApiError(422, "Closing date must be in the future.");
  const v = await prisma.vacancy.create({
    data: {
      title: str(b.title, "Title", { max: 120 }),
      discipline, level, province,
      municipality: str(b.municipality, "Town / municipality", { required: false, max: 80 }) || "-",
      description: str(b.description, "Description", { max: 1500 }),
      stipend: str(b.stipend, "Stipend", { required: false, max: 80 }) || null,
      closingDate: closing,
      targetDisciplines: list(b.targetDisciplines, DISCIPLINES, "Target disciplines"),
      targetLevels: list(b.targetLevels, LEVELS, "Target levels"),
      targetProvinces: list(b.targetProvinces, PROVINCES, "Target provinces"),
      targetLearnerTypes: list(b.targetLearnerTypes, LEARNER_TYPES, "Target learner types"),
      projectId, contractorId, createdById: u.id,
    },
  });
  await audit(prisma, { actorId: u.id, action: "VACANCY_POSTED", entityType: "Vacancy", entityId: v.id, detail: { title: v.title, rules: { d: v.targetDisciplines, l: v.targetLevels, p: v.targetProvinces, t: v.targetLearnerTypes } } });
  // Notify matching learners who opted in to job matching
  const learners = await prisma.user.findMany({ where: { role: "LEARNER", consents: { some: { partnerId: "p-contractors", status: "GIVEN" } } } });
  let notified = 0;
  for (const l of learners) if (matchVacancy(v, l).ok) {
    await notify(prisma, l.id, `New vacancy for you: ${v.title}`, "/jobs");
    notified++;
  }
  return ok({ vacancy: v, notified }, 201);
});
