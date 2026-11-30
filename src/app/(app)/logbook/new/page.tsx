import { maxDailyHours } from "@/lib/hours-input";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseOutcomes } from "@/lib/templates";
import { PageHeader } from "@/components/ui";
import { EntryForm } from "@/components/EntryForm";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { copyFor, readLocale } from "@/i18n/messages";
import { cookies } from "next/headers";

export default async function NewEntry() {
  const u = await requireUser(["LEARNER"]);
  const locale = readLocale((await cookies()).get("cidb_lang")?.value);
  const c = copyFor(locale);
  const placements = await prisma.placement.findMany({ where: { learnerId: u.id }, include: { project: true } });
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex justify-end"><LanguageSwitcher locale={locale} /></div>
      <PageHeader back="/logbook" title={c.newEntry} subtitle={`${u.template?.name ?? ""}`} />
      <EntryForm
        locale={locale}
        outcomes={parseOutcomes(u.template?.outcomes ?? "[]")}
        guidance={u.template?.guidance ?? ""}
        projects={placements.map((p) => ({ id: p.project.id, name: p.project.name, active: p.status === "ACTIVE" }))}
        maxHours={maxDailyHours()}
      />
    </div>
  );
}
