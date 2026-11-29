import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { canViewLearner } from "@/lib/access";
import { evidenceSource, signedGetUrl } from "@/lib/object-storage";
import { readUpload } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/** Evidence files are streamed only to people allowed to see them (SEC-1, POPIA). */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const u = await apiUser();
  const { id } = await ctx.params;
  const ev = await prisma.evidence.findUnique({ where: { id }, include: { entry: true } });
  if (!ev || !(await canViewLearner(u, ev.entry.learnerId, "evidence"))) throw new ApiError(404, "File not found.");
  if (evidenceSource(ev) === "object") return Response.redirect(signedGetUrl(ev.storedName, 60), 302);
  const buf = ev.bytes ? Buffer.from(ev.bytes) : await readUpload(ev.storedName);
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": ev.mimeType,
      "content-length": String(buf.length),
      "content-disposition": `inline; filename="${ev.fileName.replace(/"/g, "")}"`,
      "cache-control": "private, max-age=3600",
      "x-content-sha256": ev.sha256,
      ...(ev.mimeType === "image/svg+xml" ? { "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
    },
  });
});
