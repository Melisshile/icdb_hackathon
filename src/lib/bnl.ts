import { prisma } from "./db";
import { audit } from "./audit";
import { BNL_PARTNER_ID } from "./constants";
import type { BnlLearnerPayload } from "./bnl-mock";
import { deliverBnl, shouldQueue } from "./integrations/bnl";
import { enqueueBnl } from "./outbox";

export async function buildBnlPayload(userId: string): Promise<BnlLearnerPayload | null> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      template: true,
      professionalBody: true,
      consents: { where: { partnerId: BNL_PARTNER_ID } },
      entries: { where: { status: "APPROVED" }, include: { signOffs: { where: { decision: "APPROVED" } } } },
    },
  });
  if (!u || !u.learnerNumber) return null;
  const consent = u.consents[0];
  if (!consent || consent.status !== "GIVEN") return null;
  const last = u.entries.reduce<Date | null>((a, e) => (!a || e.date > a ? e.date : a), null);
  // Data minimisation (POPIA s10): no name, ID number, phone or email leaves the LMS.
  return {
    schema: "cidb-lms.bnl.learner.v1",
    learnerNumber: u.learnerNumber,
    consentReceipt: consent.receiptNo,
    category: (u.learnerType ?? "LEARNER").toLowerCase(),
    discipline: u.discipline,
    professionalBody: u.professionalBody?.code ?? null,
    qualificationLevel: u.level,
    province: u.province,
    logbook: {
      templateCode: u.template?.code ?? null,
      verifiedHours: Math.round(u.entries.reduce((a, e) => a + e.hours, 0) * 10) / 10,
      verifiedEntries: u.entries.length,
      lastVerifiedOn: last ? last.toISOString().slice(0, 10) : null,
    },
    signOffDigests: u.entries.flatMap((e) => e.signOffs.map((s) => s.digest)).slice(-50),
    sentAt: new Date().toISOString(),
  };
}

/** INT-1: send (or refresh) a learner's record to the CBE BNL - only with consent. */
export async function syncLearnerToBnl(userId: string, actorId: string | null) {
  const payload = await buildBnlPayload(userId);
  if (!payload) {
    const ev = await prisma.integrationEvent.create({
      data: { userId, system: "CBE_BNL", operation: "UPSERT_LEARNER", status: "SKIPPED", request: "{}", response: JSON.stringify({ reason: "No active consent for CBE BNL" }) },
    });
    return { ok: false, event: ev };
  }
  const call = { method: "POST" as const, learnerNumber: payload.learnerNumber, payload };
  const res = await deliverBnl(call);
  if (shouldQueue(res.status)) await enqueueBnl("UPSERT_LEARNER", call);
  const ok = res.status >= 200 && res.status < 300;
  const ev = await prisma.integrationEvent.create({
    data: {
      userId,
      system: "CBE_BNL",
      operation: "UPSERT_LEARNER",
      status: ok ? "ACCEPTED" : "FAILED",
      reference: (res.body.reference as string) ?? null,
      httpStatus: res.status,
      request: JSON.stringify(payload),
      response: JSON.stringify(res.body),
    },
  });
  await audit(prisma, { actorId, action: ok ? "DATA_SHARED" : "DATA_SHARE_FAILED", entityType: "IntegrationEvent", entityId: ev.id, detail: { system: "CBE BNL", learnerNumber: payload.learnerNumber, httpStatus: res.status, reference: res.body.reference ?? null } });
  return { ok, event: ev };
}

/** INT-2: on withdrawal, ask the BNL to erase the record and log it. */
export async function withdrawLearnerFromBnl(userId: string, actorId: string | null) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u?.learnerNumber) return { ok: false };
  const call = { method: "DELETE" as const, learnerNumber: u.learnerNumber };
  const res = await deliverBnl(call);
  if (shouldQueue(res.status)) await enqueueBnl("WITHDRAW_LEARNER", call);
  const ok = res.status === 200 || res.status === 404;
  const ev = await prisma.integrationEvent.create({
    data: { userId, system: "CBE_BNL", operation: "WITHDRAW_LEARNER", status: ok ? "ACCEPTED" : "FAILED", reference: (res.body.reference as string) ?? null, httpStatus: res.status, request: JSON.stringify({ learnerNumber: u.learnerNumber }), response: JSON.stringify(res.body) },
  });
  await audit(prisma, { actorId, action: "DATA_SHARE_WITHDRAWN", entityType: "IntegrationEvent", entityId: ev.id, detail: { system: "CBE BNL", learnerNumber: u.learnerNumber, httpStatus: res.status } });
  return { ok, event: ev };
}
