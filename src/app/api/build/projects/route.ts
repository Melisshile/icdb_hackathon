import { apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { allProjectsCompliance } from "@/lib/compliance";

/** DASH-2: projects with CSDG target vs achieved and the Practice Guideline checklist. */
export const GET = handle(async () => {
  const u = await apiUser(["ADMIN", "CONTRACTOR"]);
  const list = await allProjectsCompliance(u.role === "CONTRACTOR" ? { contractorId: u.contractorId ?? "-" } : {});
  return ok({
    projects: list.map((x) => ({
      id: x.project.id, contractNumber: x.project.contractNumber, name: x.project.name, client: x.project.client, contractor: x.project.contractor.name, province: x.project.province,
      classOfWorks: x.project.classOfWorks, contractValue: x.project.contractValue, csdgTarget: Math.round(x.csdg.target), csdgAchieved: Math.round(x.csdg.achieved), progress: x.csdg.progress,
      status: x.csdg.status, beneficiaries: x.csdg.beneficiaries, complianceScore: x.score, checks: x.checks,
    })),
  });
});
