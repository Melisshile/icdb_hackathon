import { apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { learnerProgress } from "@/lib/progress";

/** POPIA s23: a user can see the personal information the LMS holds about them. */
export const GET = handle(async () => {
  const u = await apiUser();
  const { idNumberHash: _h, ...safe } = u;
  void _h;
  return ok({ user: safe, progress: u.role === "LEARNER" ? await learnerProgress(u.id) : null });
});
