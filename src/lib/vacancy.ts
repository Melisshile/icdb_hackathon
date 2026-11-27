import { prisma } from "./db";
import { matchVacancy } from "./matching";

export async function countMatches(rules: { targetDisciplines: string; targetLevels: string; targetProvinces: string; targetLearnerTypes: string }) {
  const learners = await prisma.user.findMany({ where: { role: "LEARNER" }, select: { discipline: true, level: true, province: true, learnerType: true, consents: { where: { partnerId: "p-contractors", status: "GIVEN" }, select: { id: true } } } });
  const matched = learners.filter((l) => matchVacancy(rules, l).ok);
  return { matched: matched.length, reachable: matched.filter((l) => l.consents.length > 0).length, total: learners.length };
}
