import { prisma } from "./db";
import { audit } from "./audit";
import { notify } from "./notify";
import { normaliseContact } from "./otp";

/** A mentor account with this phone or email, or null. Bad input is treated as "not found". */
export async function findMentorByContact(raw: string | null | undefined): Promise<{ id: string; name: string } | null> {
  const v = (raw ?? "").trim();
  if (!v) return null;
  let c: { kind: "email" | "phone"; value: string };
  try {
    c = normaliseContact(v);
  } catch {
    return null;
  }
  return prisma.user.findFirst({ where: { role: "MENTOR", ...(c.kind === "email" ? { email: c.value } : { phone: c.value }) }, select: { id: true, name: true } });
}

/**
 * Optional fallback for self-registration: DEFAULT_MENTOR_EMAIL names a mentor (for example the TVET/UoT WIL coordinator's
 * mentor account) who receives learners until their own site mentor is linked. Unset = no automatic mentor.
 */
export async function defaultMentorId(env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const email = (env.DEFAULT_MENTOR_EMAIL ?? "").trim().toLowerCase();
  if (!email) return null;
  const m = await prisma.user.findFirst({ where: { role: "MENTOR", email }, select: { id: true } });
  return m?.id ?? null;
}

/**
 * Links a learner to a mentor and moves the learner's waiting entries (no mentor yet) into that mentor's sign-off queue.
 * Returns how many waiting entries were handed over.
 */
export async function linkMentor(learnerId: string, mentorId: string, actorId: string, via: string): Promise<number> {
  const learner = await prisma.user.update({ where: { id: learnerId }, data: { mentorId }, select: { name: true } });
  const moved = await prisma.logbookEntry.updateMany({ where: { learnerId, mentorId: null, status: "PENDING" }, data: { mentorId } });
  await audit(prisma, { actorId, action: "MENTOR_LINKED", entityType: "User", entityId: learnerId, detail: { mentorId, via, waitingEntries: moved.count } });
  await notify(prisma, mentorId, `${learner.name} linked you as their mentor${moved.count ? ` - ${moved.count} entr${moved.count === 1 ? "y is" : "ies are"} waiting for sign-off` : ""}.`, `/learners/${learnerId}`);
  return moved.count;
}
