import { apiUser, handle } from "@/lib/auth";
import { ok, readJson } from "@/lib/http";
import { countMatches } from "@/lib/vacancy";

/** Live audience preview while the contractor sets targeting rules (JOB-2). Counts only, no personal data. */
export const POST = handle(async (req: Request) => {
  await apiUser(["CONTRACTOR", "ADMIN"]);
  const b = await readJson<Record<string, string[]>>(req);
  const j = (k: string) => (Array.isArray(b[k]) ? b[k]!.join(",") : "");
  return ok(await countMatches({ targetDisciplines: j("targetDisciplines"), targetLevels: j("targetLevels"), targetProvinces: j("targetProvinces"), targetLearnerTypes: j("targetLearnerTypes") }));
});
