import { apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { learnerStats, parseFilters } from "@/lib/stats";
import { visibleLearnerIds } from "@/lib/access";

/** DASH-1 JSON (counts only - no personal data). DASH-5: partners see only consented learners. */
export const GET = handle(async (req: Request) => {
  const u = await apiUser(["ADMIN", "PARTNER", "CONTRACTOR"]);
  const s = await learnerStats(parseFilters(new URL(req.url).searchParams), await visibleLearnerIds(u));
  const { rows, atRisk, ...rest } = s;
  void rows;
  return ok({ ...rest, atRisk: atRisk.length });
});
