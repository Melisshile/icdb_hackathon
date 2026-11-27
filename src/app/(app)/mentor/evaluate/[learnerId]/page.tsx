import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { EvaluationForm } from "@/components/EvaluationForm";
import { SITE_LOGBOOK_BUILDING, RATING_SCALE, FREQUENCIES } from "@/lib/cidb-official";

export default async function Evaluate({ params }: { params: Promise<{ learnerId: string }> }) {
  const u = await requireUser(["MENTOR"]);
  const { learnerId } = await params;
  const l = await prisma.user.findUnique({ where: { id: learnerId }, include: { evaluationsReceived: { select: { sectionCode: true } }, placements: { include: { project: true } } } });
  if (!l || l.mentorId !== u.id) notFound();
  const done = [...new Set(l.evaluationsReceived.map((e) => e.sectionCode))];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back="/mentor/learners" title="cidb Learner Site Logbook" subtitle={`${l.name} (${l.learnerNumber}) - ${l.placements[0]?.project.name ?? ""} - Site Supervisor: ${u.name}`} />
      <EvaluationForm learnerId={l.id} sections={SITE_LOGBOOK_BUILDING} scale={[...RATING_SCALE]} frequencies={[...FREQUENCIES]} done={done} />
    </div>
  );
}
