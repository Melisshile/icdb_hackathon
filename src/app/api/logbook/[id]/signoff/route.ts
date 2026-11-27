import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { DECISIONS, type Decision } from "@/lib/constants";
import { signOffDigest } from "@/lib/signoff";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { syncLearnerToBnl } from "@/lib/bnl";

type Ctx = { params: Promise<{ id: string }> };

/** LOG-3 / LOG-4: mentor signs off, requests changes or rejects, with comment, who and when. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const u = await apiUser(["MENTOR"]);
  const { id } = await ctx.params;
  const b = await readJson<{ decision?: string; comment?: string }>(req);
  const decision = str(b.decision, "Decision") as Decision;
  if (!DECISIONS.includes(decision)) throw new ApiError(422, "Decision must be APPROVED, REVISION or REJECTED.");
  const comment = str(b.comment, "Comment", { required: decision !== "APPROVED", max: 1000 });
  const entry = await prisma.logbookEntry.findUnique({ where: { id }, include: { evidence: true, learner: true } });
  if (!entry) throw new ApiError(404, "Entry not found.");
  if (entry.mentorId !== u.id && entry.learner.mentorId !== u.id) throw new ApiError(403, "Only the assigned mentor can sign off this entry.");
  if (entry.status !== "PENDING") throw new ApiError(409, "This entry has already been signed off.");

  const signedAt = new Date();
  const { digest, verifyCode } = signOffDigest({
    entryId: entry.id, learnerId: entry.learnerId, date: entry.date, activity: entry.activity, outcomeCode: entry.outcomeCode, hours: entry.hours, notes: entry.notes,
    evidenceHashes: entry.evidence.map((e) => e.sha256), mentorId: u.id, decision, comment, signedAt,
  });
  const result = await prisma.$transaction(async (tx) => {
    const so = await tx.signOff.create({ data: { entryId: id, mentorId: u.id, decision, comment, digest, verifyCode, createdAt: signedAt } });
    await tx.logbookEntry.update({ where: { id }, data: { status: decision, mentorId: u.id } });
    await audit(tx, { actorId: u.id, action: decision === "APPROVED" ? "ENTRY_SIGNED_OFF" : decision === "REVISION" ? "ENTRY_REVISION_REQUESTED" : "ENTRY_REJECTED", entityType: "SignOff", entityId: so.id, detail: { entryId: id, verifyCode, digest, comment } });
    await tx.notification.updateMany({ where: { userId: u.id, link: `/mentor/entries/${id}` }, data: { read: true } });
    await notify(tx, entry.learnerId, decision === "APPROVED" ? `Verified: ${entry.hours} h signed off by ${u.name}.` : decision === "REVISION" ? `Changes requested by ${u.name}: ${comment.slice(0, 80)}` : `Entry rejected by ${u.name}: ${comment.slice(0, 80)}`, `/logbook/${id}`);
    return so;
  });
  // Keep the CBE BNL copy current when the learner has consented (INT-1)
  if (decision === "APPROVED") {
    const c = await prisma.consent.findFirst({ where: { userId: entry.learnerId, partnerId: "p-cbe-bnl", status: "GIVEN" } });
    if (c) await syncLearnerToBnl(entry.learnerId, u.id);
  }
  return ok({ signOff: result, verifyUrl: `/verify/${verifyCode}` }, 201);
});
