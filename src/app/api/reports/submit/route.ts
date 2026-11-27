import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { assertProjectAccess } from "@/lib/project-access";
import { audit } from "@/lib/audit";

/** Record submission of Form A2 / A3 / A5 to the Employer's Representative (drives the PG 1a deadlines). */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["ADMIN", "CONTRACTOR"]);
  const b = await readJson<{ projectId?: string; form?: string }>(req);
  const projectId = str(b.projectId, "Project");
  const form = str(b.form, "Form");
  if (!["A2", "A3", "A5"].includes(form)) throw new ApiError(422, "Form must be A2, A3 or A5.");
  const p = await assertProjectAccess(u, projectId);
  if (form === "A5" && p.status !== "COMPLETED") throw new ApiError(409, "Form A5 is submitted after practical completion.");
  const now = new Date();
  const r = await prisma.complianceReport.create({ data: { projectId, form, periodEnd: now, submittedById: u.id, sha256: createHash("sha256").update(`${projectId}|${form}|${now.toISOString()}|${u.id}`).digest("hex") } });
  await audit(prisma, { actorId: u.id, action: "COMPLIANCE_REPORT_SUBMITTED", entityType: "ComplianceReport", entityId: r.id, detail: { projectId, form } });
  return ok({ report: r }, 201);
});
