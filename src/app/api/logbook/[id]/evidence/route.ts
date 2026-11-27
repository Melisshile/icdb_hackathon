import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { saveUpload } from "@/lib/storage";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

/** LOG-6: attach a photo or document. Stored locally with its SHA-256 (tamper evidence). */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const u = await apiUser(["LEARNER"]);
  const { id } = await ctx.params;
  const entry = await prisma.logbookEntry.findUnique({ where: { id } });
  if (!entry || entry.learnerId !== u.id) throw new ApiError(404, "Entry not found.");
  if (entry.status === "APPROVED" || entry.status === "REJECTED") throw new ApiError(409, "Evidence cannot be added after sign-off.");
  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) throw new ApiError(422, "Choose a photo or document.");
  if (files.length > 5) throw new ApiError(422, "Up to 5 files per upload.");
  const saved = [];
  for (const f of files) {
    let s;
    try {
      s = await saveUpload(f);
    } catch (e) {
      throw new ApiError(422, (e as Error).message);
    }
    const ev = await prisma.evidence.create({ data: { entryId: id, ...s } });
    await audit(prisma, { actorId: u.id, action: "EVIDENCE_UPLOADED", entityType: "Evidence", entityId: ev.id, detail: { entryId: id, sha256: s.sha256, size: s.size } });
    saved.push({ id: ev.id, fileName: ev.fileName, mimeType: ev.mimeType, size: ev.size, sha256: ev.sha256 });
  }
  return ok({ evidence: saved }, 201);
});
