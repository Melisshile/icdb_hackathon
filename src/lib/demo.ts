import { prisma } from "./db";
import type { DemoAccount } from "@/components/RoleSwitcher";

const FEATURED_LEARNERS = ["u-l-thando", "u-l-lerato", "u-l-sipho", "u-l-ayanda", "u-l-new"];

export async function demoAccounts(): Promise<DemoAccount[]> {
  const users = await prisma.user.findMany({
    where: { demoPersona: true, OR: [{ role: { not: "LEARNER" } }, { id: { in: FEATURED_LEARNERS } }] },
    include: { partner: true, contractor: true, template: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
  return users.map((u) => ({
    id: u.id,
    name: u.name,
    role: u.role,
    detail:
      u.role === "LEARNER"
        ? `${u.learnerType?.toLowerCase() ?? "learner"}, ${u.discipline ?? ""}`
        : u.role === "MENTOR"
          ? u.title ?? "Mentor"
          : u.role === "CONTRACTOR"
            ? u.contractor?.name ?? "Contractor"
            : u.role === "PARTNER"
              ? u.partner?.code ?? "Partner"
              : "cidb",
  }));
}
