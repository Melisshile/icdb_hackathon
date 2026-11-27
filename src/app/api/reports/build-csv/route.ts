import { apiUser, handle } from "@/lib/auth";
import { allProjectsCompliance } from "@/lib/compliance";
import { toCsv } from "@/lib/forms-xlsx";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";

/** DASH-4: BUILD compliance report as CSV (opens in Excel). */
export const GET = handle(async () => {
  const u = await apiUser(["ADMIN", "CONTRACTOR"]);
  const list = await allProjectsCompliance(u.role === "CONTRACTOR" ? { contractorId: u.contractorId ?? "-" } : {});
  const checkKeys = list[0]?.checks.map((c) => c.key) ?? [];
  const rows: (string | number)[][] = [
    ["Contract number", "Project", "Client", "Contractor", "CRS number", "Province", "Municipality", "Class of works", "Contract value (R)", "CSDG %", "CSDG target (R)", "CSDG achieved (R)", "Progress %", "Time elapsed %", "Status", "Beneficiaries", "Employed share %", "Compliance score %", ...checkKeys.map((k) => `Check ${k}`)],
  ];
  for (const x of list) {
    rows.push([
      x.project.contractNumber, x.project.name, x.project.client, x.project.contractor.name, x.project.contractor.crsNumber, x.project.province, x.project.municipality, x.project.classOfWorks,
      Math.round(x.project.contractValue), (x.csdg.pf * 100).toFixed(2), Math.round(x.csdg.target), Math.round(x.csdg.achieved), Math.round(x.csdg.progress * 100), Math.round(x.csdg.elapsed * 100), x.csdg.status,
      x.csdg.beneficiaries, Math.round(x.csdg.employedShare * 100), Math.round(x.score * 100), ...x.checks.map((c) => `${c.status.toUpperCase()}: ${c.detail}`),
    ]);
  }
  await audit(prisma, { actorId: u.id, action: "REPORT_EXPORTED", entityType: "Report", entityId: "build-csv", detail: { projects: list.length } });
  return new Response("\uFEFF" + toCsv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="cidb_BUILD_compliance_${new Date().toISOString().slice(0, 10)}.csv"` } });
});
