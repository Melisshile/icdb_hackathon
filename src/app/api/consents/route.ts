import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { setConsent } from "@/lib/consent";

/** INT-2: a learner sees every partner, what is shared and the date given / withdrawn. */
export const GET = handle(async () => {
  const u = await apiUser(["LEARNER"]);
  const [partners, consents, events] = await Promise.all([
    prisma.partner.findMany({ where: { type: { not: "CIDB" } }, orderBy: { name: "asc" } }),
    prisma.consent.findMany({ where: { userId: u.id } }),
    prisma.integrationEvent.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return ok({ partners: partners.map((p) => ({ ...p, consent: consents.find((c) => c.partnerId === p.id) ?? null })), integrationEvents: events });
});

/** REG-4 / INT-2: give, decline or withdraw consent at any time. */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["LEARNER"]);
  const b = await readJson<{ partnerId?: string; decision?: string }>(req);
  const decision = str(b.decision, "Decision");
  if (!["GIVEN", "DECLINED", "WITHDRAWN"].includes(decision)) throw new ApiError(422, "Decision must be GIVEN, DECLINED or WITHDRAWN.");
  const res = await setConsent(u.id, str(b.partnerId, "Partner"), decision as "GIVEN" | "DECLINED" | "WITHDRAWN", u.id);
  return ok(res);
});
