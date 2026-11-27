import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { parseOutcomes } from "@/lib/templates";
import { visibleLearnerIds } from "@/lib/access";

/** GET: entries the caller may see (SEC-1). Optional ?status=PENDING&learnerId= */
export const GET = handle(async (req: Request) => {
  const u = await apiUser();
  const url = new URL(req.url);
  const ids = await visibleLearnerIds(u);
  const learnerId = url.searchParams.get("learnerId");
  const status = url.searchParams.get("status");
  const where = {
    ...(ids === "ALL" ? {} : { learnerId: { in: ids } }),
    ...(learnerId ? { learnerId } : {}),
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
  const hours = Number(b.hours);
  if (!(hours > 0 && hours <= 24 * 7)) throw new ApiError(422, "Hours must be between 0.5 and 168.");
  const outcomes = parseOutcomes(u.template.outcomes);
  const outcomeCode = str(b.outcomeCode, "Competency / outcome");
  if (!outcomes.some((o) => o.code === outcomeCode)) throw new ApiError(422, "Choose an outcome from your logbook template.");
  const clientRef = b.clientRef ? str(b.clientRef, "clientRef", { max: 64 }) : null;
  if (clientRef) {
    const dup = await prisma.logbookEntry.findUnique({ where: { clientRef } });
    if (dup) return ok({ entry: dup, duplicate: true }, 409);
  }
  let projectId: string | null = b.projectId || null;
  if (!projectId) {
    const pl = await prisma.placement.findFirst({ where: { learnerId: u.id, status: "ACTIVE" } });
    projectId = pl?.projectId ?? null;
  }
  const entry = await prisma.logbookEntry.create({
    data: {
      learnerId: u.id,
      mentorId: u.mentorId,
      templateId: u.templateId,
      projectId,
      date,
      activity: str(b.activity, "Activity", { max: 400 }),
      outcomeCode,
      hours: Math.round(hours * 2) / 2,
      notes: str(b.notes, "Notes", { required: false, max: 1000 }),
      clientRef,
      capturedOffline: !!b.capturedOffline,
    },
  });
  await audit(prisma, { actorId: u.id, action: "ENTRY_SUBMITTED", entityType: "LogbookEntry", entityId: entry.id, detail: { hours: entry.hours, outcome: outcomeCode, offline: entry.capturedOffline } });
  if (u.mentorId) await notify(prisma, u.mentorId, `${u.name} submitted ${entry.hours} h for sign-off: ${entry.activity.slice(0, 60)}`, `/mentor/entries/${entry.id}`);
  return ok({ entry }, 201);
});
