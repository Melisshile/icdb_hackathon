import { prisma } from "./db";
import { signOffDigest } from "./signoff";

/** Public verification of a sign-off (SO-xxxx) or PoE export (POE-xxxx). Shows no personal contact data. */
export async function verifyCode(code: string) {
  const c = code.trim().toUpperCase();
  if (c.startsWith("SO-")) {
    const so = await prisma.signOff.findUnique({ where: { verifyCode: c }, include: { mentor: true, entry: { include: { evidence: true, learner: true, template: true, project: true } } } });
    if (!so) return { kind: "none" as const };
    const recomputed = signOffDigest({
      entryId: so.entry.id, learnerId: so.entry.learnerId, date: so.entry.date, activity: so.entry.activity, outcomeCode: so.entry.outcomeCode, hours: so.entry.hours, notes: so.entry.notes,
      evidenceHashes: so.entry.evidence.map((e) => e.sha256), mentorId: so.mentorId, decision: so.decision, comment: so.comment, signedAt: so.createdAt,
    });
    return { kind: "signoff" as const, intact: recomputed.digest === so.digest, so };
  }
  if (c.startsWith("POE-")) {
    const p = await prisma.poeExport.findUnique({ where: { verifyCode: c }, include: { learner: { include: { template: true } } } });
    if (!p) return { kind: "none" as const };
    return { kind: "poe" as const, poe: p };
  }
  return { kind: "none" as const };
}
