import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { canViewLearner } from "@/lib/access";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { dayWindow, fitsInDay, hoursError, maxDailyHours, parseHours } from "@/lib/hours-input";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const u = await apiUser();
  const { id } = await ctx.params;
  const entry = await prisma.logbookEntry.findUnique({ where: { id }, include: { evidence: true, signOffs: { include: { mentor: { select: { name: true, title: true } } } }, template: true, project: true } });
  if (!entry || !(await canViewLearner(u, entry.learnerId, "logbook"))) throw new ApiError(404, "Entry not found.");
  return ok({ entry });
});

/** Learner edits and re-submits an entry after "Request revision" (LOG-3 loop). */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const u = await apiUser(["LEARNER"]);
  const { id } = await ctx.params;
  const entry = await prisma.logbookEntry.findUnique({ where: { id } });
  if (!entry || entry.learnerId !== u.id) throw new ApiError(404, "Entry not found.");
  if (entry.status !== "REVISION") throw new ApiError(409, "Only entries with requested changes can be edited.");
  const b = await readJson<{ activity?: string; hours?: number; notes?: string }>(req);
  const maxHours = maxDailyHours();
  // Only a changed value is checked, so an older entry recorded before the daily cap can still be fixed and resubmitted.
  const changed = b.hours != null && Number(b.hours) !== entry.hours;
  const hours = changed ? parseHours(Number(b.hours), maxHours) : entry.hours;
  if (hours == null) throw new ApiError(422, hoursError(maxHours));
  if (changed) {
    const sameDay = await prisma.logbookEntry.aggregate({ where: { learnerId: u.id, id: { not: id }, date: dayWindow(entry.date), status: { not: "REJECTED" } }, _sum: { hours: true } });
    if (!fitsInDay(sameDay._sum.hours ?? 0, hours, maxHours)) throw new ApiError(422, `That day already has ${sameDay._sum.hours ?? 0} h. One day can hold at most ${maxHours} h.`);
  }
  const updated = await prisma.logbookEntry.update({
    where: { id },
    data: { activity: b.activity ? str(b.activity, "Activity", { max: 400 }) : entry.activity, hours, notes: b.notes != null ? str(b.notes, "Notes", { required: false, max: 1000 }) : entry.notes, status: "PENDING", submittedAt: new Date() },
  });
  await audit(prisma, { actorId: u.id, action: "ENTRY_RESUBMITTED", entityType: "LogbookEntry", entityId: id, detail: { hours } });
  if (entry.mentorId) await notify(prisma, entry.mentorId, `${u.name} re-submitted an entry after your comments.`, `/mentor/entries/${id}`);
  return ok({ entry: updated });
});
