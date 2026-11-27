import { prisma } from "./db";

export async function nextLearnerNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const last = await prisma.user.findFirst({ where: { learnerNumber: { startsWith: `LMS-${year}-` } }, orderBy: { learnerNumber: "desc" } });
  const n = last?.learnerNumber ? Number(last.learnerNumber.split("-")[2]) + 1 : 1;
  return `LMS-${year}-${String(n).padStart(5, "0")}`;
}
