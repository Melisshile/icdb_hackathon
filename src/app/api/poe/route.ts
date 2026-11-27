import { ApiError, apiUser, handle } from "@/lib/auth";
import { canViewLearner } from "@/lib/access";
import { baseUrl } from "@/lib/http";
import { generatePoe } from "@/lib/poe";

/** LOG-5: export the Portfolio of Evidence as a file (PDF for applications, JSON for systems / INT-3). */
export const GET = handle(async (req: Request) => {
  const u = await apiUser();
  const url = new URL(req.url);
  const learnerId = url.searchParams.get("learnerId") ?? u.id;
  const format = url.searchParams.get("format") === "json" ? "json" : "pdf";
  if (!(await canViewLearner(u, learnerId, "evidence"))) throw new ApiError(403, "You may not export this learner's portfolio.");
  const out = await generatePoe(learnerId, u.id, baseUrl(req), format);
  return new Response(new Uint8Array(out.bytes), {
    headers: {
      "content-type": format === "pdf" ? "application/pdf" : "application/json",
      "content-disposition": `attachment; filename="${out.fileName}"`,
      "x-poe-verify-code": out.verifyCode,
      "x-content-sha256": out.sha256,
    },
  });
});
