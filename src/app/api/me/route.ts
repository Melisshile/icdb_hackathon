import { apiUser, handle } from "@/lib/auth";
import { ok, readJson } from "@/lib/http";
import { learnerProgress } from "@/lib/progress";
import { publicProfile } from "@/lib/public-view";
import { correctPerson, type Correction } from "@/lib/correction";

/** POPIA s23: a user can see the personal information the LMS holds about them. */
export const GET = handle(async (req: Request) => {
  const u = await apiUser(undefined, req);
  return ok({ user: publicProfile(u), progress: u.role === "LEARNER" ? await learnerProgress(u.id) : null });
});

/** POPIA correction: the learner's own details are updated now. */
export const PATCH = handle(async (req: Request) => {
  const u = await apiUser(["LEARNER"], req);
  const body = await readJson<Correction>(req);
  const result = await correctPerson(u.id, body);
  return ok(result);
});
