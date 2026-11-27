import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson } from "@/lib/http";
import { syncLearnerToBnl } from "@/lib/bnl";

/** INT-1: (re)send a consented learner record to the CBE BNL. Learners sync themselves; admins any learner. */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["LEARNER", "ADMIN"]);
  const b = await readJson<{ learnerId?: string }>(req).catch(() => ({}) as { learnerId?: string });
  const learnerId = u.role === "ADMIN" ? b.learnerId : u.id;
  if (!learnerId) throw new ApiError(422, "learnerId is required.");
  const res = await syncLearnerToBnl(learnerId, u.id);
  return ok({ ok: res.ok, event: { id: res.event.id, status: res.event.status, reference: res.event.reference, httpStatus: res.event.httpStatus, response: JSON.parse(res.event.response) } }, res.ok ? 200 : 422);
});
