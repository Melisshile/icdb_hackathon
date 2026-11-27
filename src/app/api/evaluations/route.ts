import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { SITE_LOGBOOK_BUILDING, FREQUENCIES } from "@/lib/cidb-official";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

/** cidb Learner Site Logbook: supervisor rates each focus area 1-4 with comments (official rubric). */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["MENTOR"]);
  const b = await readJson<{ learnerId?: string; sectionCode?: string; date?: string; ratings?: { rating?: number; frequency?: string; comment?: string }[]; summary?: string }>(req);
  const learner = await prisma.user.findUnique({ where: { id: str(b.learnerId, "Learner") } });
  if (!learner || learner.mentorId !== u.id) throw new ApiError(403, "You can only evaluate learners you supervise.");
  const section = SITE_LOGBOOK_BUILDING.find((s) => s.code === b.sectionCode);
  if (!section) throw new ApiError(422, "Choose a logbook section.");
  const ratings = section.items.map((item, i) => {
    const r = b.ratings?.[i];
    const rating = Number(r?.rating);
    if (![1, 2, 3, 4].includes(rating)) throw new ApiError(422, `Rate every focus area 1-4 (missing: "${item.slice(0, 40)}...").`);
    const frequency = (FREQUENCIES as readonly string[]).includes(r?.frequency ?? "") ? r!.frequency! : "Weekly";
    return { item, rating, frequency, comment: (r?.comment ?? "").slice(0, 300) };
  });
  const date = b.date ? new Date(b.date) : new Date();
  const average = Math.round((ratings.reduce((a, r) => a + r.rating, 0) / ratings.length) * 100) / 100;
  const summary = str(b.summary, "Section summary", { required: false, max: 1000 });
  const digest = createHash("sha256").update(JSON.stringify({ learner: learner.id, supervisor: u.id, section: section.code, date: date.toISOString(), ratings, summary })).digest("hex");
  const ev = await prisma.siteEvaluation.create({ data: { learnerId: learner.id, supervisorId: u.id, sectionCode: section.code, date, ratings: JSON.stringify(ratings), summary, average, digest } });
  await audit(prisma, { actorId: u.id, action: "SITE_EVALUATION_SIGNED", entityType: "SiteEvaluation", entityId: ev.id, detail: { learner: learner.learnerNumber, section: section.code, average, digest } });
  await notify(prisma, learner.id, `${u.name} completed your site logbook evaluation: ${section.title} (${average.toFixed(1)}/4). Please acknowledge.`, "/me#site-logbook");
  return ok({ evaluation: ev }, 201);
});
