import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson } from "@/lib/http";
import { A3_SUPPORTING_DOCS } from "@/lib/cidb-official";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

/** Contractor updates the Form A3/A5 supporting-documents checklist (Yes / No / N/A). */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const u = await apiUser(["CONTRACTOR", "ADMIN"]);
  const { id } = await ctx.params;
  const p = await prisma.placement.findUnique({ where: { id }, include: { project: true } });
  if (!p || (u.role === "CONTRACTOR" && p.project.contractorId !== u.contractorId)) throw new ApiError(404, "Placement not found.");
  const b = await readJson<Record<string, string>>(req);
  const cur = JSON.parse(p.supportingDocs || "{}") as Record<string, string>;
  for (const d of A3_SUPPORTING_DOCS) if (b[d.key] && ["Yes", "No", "N/A"].includes(b[d.key]!)) cur[d.key] = b[d.key]!;
  await prisma.placement.update({ where: { id }, data: { supportingDocs: JSON.stringify(cur) } });
  await audit(prisma, { actorId: u.id, action: "SUPPORTING_DOCS_UPDATED", entityType: "Placement", entityId: id, detail: cur });
  return ok({ supportingDocs: cur });
});
