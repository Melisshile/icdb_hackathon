/** Intersect a requested learner id with the caller's allow-list. "none" means the id is outside that set. */
export function learnerListScope(
  ids: string[] | "ALL",
  requested: string | null,
): { learnerId: string | { in: string[] } } | "none" | Record<string, never> {
  if (ids === "ALL") return requested ? { learnerId: requested } : {};
  if (requested) return ids.includes(requested) ? { learnerId: requested } : "none";
  return { learnerId: { in: ids } };
}

/** A repeated offline id may be acknowledged only for the learner who created it. */
export function duplicateForCaller(callerId: string, existingLearnerId: string): "own" | "foreign" {
  return existingLearnerId === callerId ? "own" : "foreign";
}

/** Who may list vacancies. Mentors and partners are not a party to another contractor's posts. */
export function vacancyListScope(role: string): "matched" | "own" | "all" | "none" {
  if (role === "LEARNER") return "matched";
  if (role === "CONTRACTOR") return "own";
  if (role === "ADMIN") return "all";
  return "none";
}

/**
 * Self-registration cannot choose a mentor. Assisted registration may, and only a user whose role is MENTOR.
 * Returns "invalid" when a requested id was supplied but is not a mentor.
 */
export function registrationMentorId(input: {
  assisted: boolean;
  actorRole: string | null;
  actorId: string | null;
  requestedMentorId: string | null;
  requestedIsMentor: boolean;
}): string | null | "invalid" {
  if (!input.assisted || !input.actorId) return null;
  if (input.actorRole === "MENTOR") return input.actorId;
  if (!input.requestedMentorId) return null;
  return input.requestedIsMentor ? input.requestedMentorId : "invalid";
}
