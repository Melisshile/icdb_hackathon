import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseOutcomes } from "@/lib/templates";
import { PageHeader } from "@/components/ui";
import { EntryForm } from "@/components/EntryForm";

export default async function NewEntry() {
  const u = await requireUser(["LEARNER"]);
  const placements = await prisma.placement.findMany({ where: { learnerId: u.id }, include: { project: true } });
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back="/logbook" title="New logbook entry" subtitle={`${u.template?.name ?? "No template"} - your mentor ${u.mentor?.name ?? ""} is notified when you save.`} />
      <EntryForm
        outcomes={parseOutcomes(u.template?.outcomes ?? "[]")}
        guidance={u.template?.guidance ?? ""}
        projects={placements.map((p) => ({ id: p.project.id, name: p.project.name, active: p.status === "ACTIVE" }))}
      />
    </div>
  );
}
