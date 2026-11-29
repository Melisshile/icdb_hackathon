import { prisma } from "./db";
import { audit } from "./audit";
import { ApiError } from "./api-error";
import { withdrawLearnerFromBnl } from "./bnl";
import { deleteObject, isObjectKey } from "./object-storage";

/**
 * Removes the person's identity now. Verified hours and the learner number stay,
 * so a contract count is not rewritten. The sign-in is ended.
 */
export async function erasePerson(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { entries: { include: { evidence: true } } },
  });
  if (!user) throw new ApiError(404, "Profile not found.");
  if (user.role !== "LEARNER") throw new ApiError(403, "Only a learner profile can be erased here.");
  if (user.erasedAt) throw new ApiError(409, "This profile is already erased.");

  if (user.learnerNumber) await withdrawLearnerFromBnl(userId, userId);
  for (const entry of user.entries) {
    for (const file of entry.evidence) {
      if (isObjectKey(file.storedName)) await deleteObject(file.storedName).catch(() => undefined);
    }
  }

  const contacts = [user.email, user.phone].filter((value): value is string => Boolean(value));
  await prisma.$transaction(async (tx) => {
    await tx.evidence.deleteMany({ where: { entry: { learnerId: userId } } });
    if (contacts.length) await tx.otpChallenge.deleteMany({ where: { contact: { in: contacts } } });
    await tx.notification.deleteMany({ where: { userId } });
    await tx.consent.updateMany({ where: { userId, status: "GIVEN" }, data: { status: "WITHDRAWN", withdrawnAt: new Date() } });
    await tx.user.update({
      where: { id: userId },
      data: {
        name: "Erased learner",
        firstName: null,
        surname: null,
        initials: null,
        title: null,
        email: null,
        phone: null,
        municipality: null,
        gender: null,
        ageBand: null,
        idNumberHash: null,
        idNumberMasked: null,
        qualification: null,
        institutionName: null,
        alternateIdType: null,
        equity: null,
        disabilityStatus: null,
        homeLanguage: null,
        nationality: null,
        citizenResidenceStatus: null,
        sessionEpoch: { increment: 1 },
        erasedAt: new Date(),
      },
    });
    await audit(tx, { actorId: null, action: "PERSON_ERASED", entityType: "User", entityId: userId, detail: { learnerNumber: user.learnerNumber } });
  });
}
