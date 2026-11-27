import { randomBytes } from "node:crypto";
import { prisma } from "./db";
import { audit } from "./audit";
import { BNL_PARTNER_ID } from "./constants";
import { syncLearnerToBnl, withdrawLearnerFromBnl } from "./bnl";

function receiptNo() {
  return "CR-" + randomBytes(3).toString("hex").toUpperCase();
}

/**
 * REG-4 / INT-2 / SEC-3: give, decline or withdraw consent for one partner.
 * Every change is a consent receipt + audit row. CBE BNL consent triggers INT-1.
 */
export async function setConsent(userId: string, partnerId: string, decision: "GIVEN" | "DECLINED" | "WITHDRAWN", actorId: string | null) {
  const partner = await prisma.partner.findUnique({ where: { id: partnerId } });
  if (!partner) throw new Error("Unknown partner");
  const existing = await prisma.consent.findUnique({ where: { userId_partnerId: { userId, partnerId } } });
  const now = new Date();
  let status = decision;
  if (decision === "WITHDRAWN" && existing?.status !== "GIVEN") status = "DECLINED";
  const consent = existing
    ? await prisma.consent.update({
        where: { id: existing.id },
        data: {
          status,
          receiptNo: status === "GIVEN" && existing.status !== "GIVEN" ? receiptNo() : existing.receiptNo,
          givenAt: status === "GIVEN" ? now : existing.givenAt,
          withdrawnAt: status === "WITHDRAWN" ? now : status === "GIVEN" ? null : existing.withdrawnAt,
        },
      })
    : await prisma.consent.create({
        data: { userId, partnerId, scope: partner.sharedData, status, receiptNo: receiptNo(), givenAt: status === "GIVEN" ? now : null },
      });

  await audit(prisma, {
    actorId,
    action: status === "GIVEN" ? "CONSENT_GIVEN" : status === "WITHDRAWN" ? "CONSENT_WITHDRAWN" : "CONSENT_DECLINED",
    entityType: "Consent",
    entityId: consent.id,
    detail: { receipt: consent.receiptNo, partner: partner.code, scope: consent.scope },
  });

  let integration: { ok: boolean } | null = null;
  if (partnerId === BNL_PARTNER_ID) {
    if (status === "GIVEN") integration = await syncLearnerToBnl(userId, actorId);
    if (status === "WITHDRAWN") integration = await withdrawLearnerFromBnl(userId, actorId);
  }
  return { consent, integration };
}
