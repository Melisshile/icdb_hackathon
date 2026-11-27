import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { VacancyForm } from "@/components/VacancyForm";
import { DISCIPLINES, LEVELS, PROVINCES, LEARNER_TYPES, LEARNER_TYPE_LABEL } from "@/lib/constants";

export default async function NewVacancy() {
  const u = await requireUser(["CONTRACTOR"]);
  const projects = await prisma.project.findMany({ where: { contractorId: u.contractorId ?? "-", status: "ACTIVE" }, select: { id: true, name: true, province: true, municipality: true } });
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back="/contractor/vacancies" title="Post a vacancy" subtitle="Set who should see it. The audience counter updates as you choose." />
      <VacancyForm projects={projects} disciplines={[...DISCIPLINES]} levels={[...LEVELS]} provinces={[...PROVINCES]} types={LEARNER_TYPES.map((t) => ({ v: t, l: LEARNER_TYPE_LABEL[t] }))} />
    </div>
  );
}
