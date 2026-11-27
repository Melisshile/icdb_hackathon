import { Prisma } from "@prisma/client";
import { prisma } from "./db";

export function formatLearnerNumber(year: number, n: number): string {
  return `LMS-${year}-${String(n).padStart(5, "0")}`;
}

export function isLearnerNumberConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
  const target = error.meta?.target;
  const text = Array.isArray(target) ? target.join(",") : String(target ?? "");
  return text.toLowerCase().includes("learnernumber");
}

export async function nextLearnerNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const last = await prisma.user.findFirst({ where: { learnerNumber: { startsWith: `LMS-${year}-` } }, orderBy: { learnerNumber: "desc" } });
  const n = last?.learnerNumber ? Number(last.learnerNumber.split("-")[2]) + 1 : 1;
  return formatLearnerNumber(year, Number.isFinite(n) ? n : 1);
}

/** Allocate a learner number and retry when a concurrent registration took the same one. */
export async function withLearnerNumber<T>(create: (learnerNumber: string) => Promise<T>): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await create(await nextLearnerNumber());
    } catch (error) {
      last = error;
      if (!isLearnerNumberConflict(error)) throw error;
    }
  }
  throw last instanceof Error ? last : new Error("Could not allocate a learner number.");
}
