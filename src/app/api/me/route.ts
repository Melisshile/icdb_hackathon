import { apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { learnerProgress } from "@/lib/progress";
import { publicProfile } from "@/lib/public-view";

/** POPIA s23: a user can see the personal information the LMS holds about them. */
export const GET = handle(async (req: Request) => {
  const u = await apiUser(undefined, req);
  return ok({ user: publicProfile(u), progress: u.role === "LEARNER" ? await learnerProgress(u.id) : null });
});
