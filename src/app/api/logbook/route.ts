import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { parseOutcomes } from "@/lib/templates";
import { activityCodeOf } from "@/lib/official-logbooks";
import { visibleLearnerIds } from "@/lib/access";
import { duplicateForCaller, learnerListScope } from "@/lib/guards";
import { dayWindow, fitsInDay, hoursError, maxDailyHours, parseHours } from "@/lib/hours-input";
import { placementBlock } from "@/lib/logbook-access";

/** GET: entries the caller may see (SEC-1). Optional ?status=PENDING&learnerId= */
export const GET = handle(async (req: Request) => {
  const u = await apiUser();
  const url = new URL(req.url);
  const ids = await visibleLearnerIds(u);
  const scope = learnerListScope(ids, url.searchParams.get("learnerId"));
  if (scope === "none") return ok({ count: 0, entries: [] });
  const status = url.searchParams.get("status");
  const where = {
    ...scope,
    ...(status ? { status } : {}),
    ...(u.role === "MENTOR" ? { mentorId: u.id } : {}),
  };
  const entries = await prisma.logbookEntry.findMany({ where, orderBy: { date: "desc" }, take: 200, include: { evidence: { select: { id: true, fileName: true, mimeType: true, sha256: true } }, signOffs: { select: { decision: true, comment: true, createdAt: true, verifyCode: true } } } });
  return ok({ count: entries.length, entries });
});

/** LOG-1 / LOG-2 / LOG-7: add a logbook entry against the learner's template outcome. */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["LEARNER"]);
  const b = await readJson<{ date?: string; activity?: string; outcomeCode?: string; hours?: number; notes?: string; projectId?: string | null; clientRef?: string; capturedOffline?: boolean }>(req);
  if (!u.templateId || !u.template) throw new ApiError(422, "No logbook template is linked to your profile yet.");
  const date = new Date(str(b.date, "Date"));
  if (isNaN(date.getTime())) throw new ApiError(422, "Date is not valid.");
  if (date.getTime() > Date.now() + 86400000) throw new ApiError(422, "You cannot log work in the future.");
  const maxHours = maxDailyHours();
  const hours = parseHours(Number(b.hours), maxHours);
  if (hours == null) throw new ApiError(422, hoursError(maxHours));
  const sameDay = await prisma.logbookEntry.aggregate({ where: { learnerId: u.id, date: dayWindow(date), status: { not: "REJECTED" } }, _sum: { hours: true } });
  const logged = sameDay._sum.hours ?? 0;
  if (!fitsInDay(logged, hours, maxHours)) throw new ApiError(422, `You already logged ${logged} h on that day. One day can hold at most ${maxHours} h.`);
  const outcomes = parseOutcomes(u.template.outcomes);
  const outcomeCode = str(b.outcomeCode, "Competency / outcome");
  const outcome = outcomes.find((o) => o.code === outcomeCode);
  if (!outcome) throw new ApiError(422, "Choose an outcome from your logbook template.");
  // Official logbooks that count signed activities (N Diploma WA/SE codes) need the code at the start of the activity.
  if (outcome.minActivities && outcome.activities?.length) {
    const code = activityCodeOf(String(b.activity ?? ""));
    if (!code || !outcome.activities.some((a) => a.code === code)) throw new ApiError(422, `Start the activity with an official ${outcome.code} code from your logbook, e.g. ${outcome.activities[0]!.code}.`);
  }
  const clientRef = b.clientRef ? str(b.clientRef, "clientRef", { max: 64 }) : null;
  if (clientRef) {
    const dup = await prisma.logbookEntry.findUnique({ where: { clientRef } });
    if (dup) {
      if (duplicateForCaller(u.id, dup.learnerId) === "foreign") throw new ApiError(409, "That offline reference is already used.");
      return ok({ duplicate: true, entry: dup });
    }
  }
  const placements = await prisma.placement.findMany({ where: { learnerId: u.id, status: "ACTIVE" }, select: { projectId: true } });
  let projectId: string | null = b.projectId || null;
  if (!projectId) projectId = placements[0]?.projectId ?? null;
  const blocked = placementBlock(projectId, placements.map((pl) => pl.projectId));
  if (blocked) throw new ApiError(403, blocked);
  const entry = await prisma.logbookEntry.create({
    data: {
      learnerId: u.id,
      mentorId: u.mentorId,
      templateId: u.templateId,
      projectId,
      date,
      activity: str(b.activity, "Activity", { max: 400 }),
      outcomeCode,
      hours,
      notes: str(b.notes, "Notes", { required: false, max: 1000 }),
      clientRef,
      capturedOffline: !!b.capturedOffline,
    },
  });
  await audit(prisma, { actorId: u.id, action: "ENTRY_SUBMITTED", entityType: "LogbookEntry", entityId: entry.id, detail: { hours: entry.hours, outcome: outcomeCode, offline: entry.capturedOffline } });
  if (u.mentorId) await notify(prisma, u.mentorId, `${u.name} submitted ${entry.hours} h for sign-off: ${entry.activity.slice(0, 60)}`, `/mentor/entries/${entry.id}`);
  return ok({ entry }, 201);
});
