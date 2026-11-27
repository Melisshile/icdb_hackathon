import { ApiError, apiUser, handle } from "@/lib/auth";
import { loadProjectForCompliance } from "@/lib/compliance";
import { buildFormA3A5 } from "@/lib/forms-xlsx";
import { assertProjectAccess, tasksByLearner } from "@/lib/project-access";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";

/** Form A3 (interim) / Form A5 (final) training report as XLSX, auto-filled from verified logbooks. */
export const GET = handle(async (req: Request) => {
  const u = await apiUser(["ADMIN", "CONTRACTOR"]);
  const url = new URL(req.url);
  const projectId = url.searchParams.get("projectId") ?? "";
  const form = url.searchParams.get("form") === "A5" ? "A5" : "A3";
  await assertProjectAccess(u, projectId);
  const project = await loadProjectForCompliance(projectId);
  if (!project) throw new ApiError(404, "Project not found.");
  const buf = await buildFormA3A5(project, form, await tasksByLearner(projectId));
  await audit(prisma, { actorId: u.id, action: "REPORT_EXPORTED", entityType: "Project", entityId: projectId, detail: { form } });
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="Form_${form}_${project.contractNumber.replace(/[^\w-]/g, "_")}.xlsx"`,
    },
  });
});
