import { handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { verifyCode } from "@/lib/verify";

type Ctx = { params: Promise<{ code: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { code } = await ctx.params;
  const r = await verifyCode(code);
  if (r.kind === "signoff")
    return ok({ valid: r.intact, type: "sign-off", code, decision: r.so.decision, hours: r.so.entry.hours, date: r.so.entry.date, learnerNumber: r.so.entry.learner.learnerNumber, mentor: `${r.so.mentor.name} ${r.so.mentor.title ?? ""}`.trim(), signedAt: r.so.createdAt, digest: r.so.digest });
  if (r.kind === "poe") return ok({ valid: true, type: "poe", code, learnerNumber: r.poe.learner.learnerNumber, entries: r.poe.entryCount, verifiedHours: r.poe.hours, sha256: r.poe.sha256, generatedAt: r.poe.createdAt });
  return ok({ valid: false, code }, 404);
});
