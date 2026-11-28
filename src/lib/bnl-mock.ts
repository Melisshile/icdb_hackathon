import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";

/** Well-known key from the repo. Rejected on Vercel so the public mock is not an open database. */
export const PUBLIC_BNL_KEY = "demo-bnl-key";

/**
 * Mock of the CBE Built Environment National Logbook (BNL) API.
 * The real API is out of scope for the hackathon (Spec section 1); cidb supplies a mock.
 * This module is the "CBE side": it validates, stores and deletes learner records.
 * HTTP surface: /api/mock/bnl/v1/learners (see /api/openapi).
 */

export type BnlLearnerPayload = {
  schema: "cidb-lms.bnl.learner.v1";
  learnerNumber: string;
  consentReceipt: string;
  category: string; // learner | student | candidate
  discipline: string | null;
  professionalBody: string | null;
  qualificationLevel: string | null;
  province: string | null;
  logbook: { templateCode: string | null; verifiedHours: number; verifiedEntries: number; lastVerifiedOn: string | null };
  signOffDigests: string[];
  sentAt: string;
};

export type BnlResult = { status: number; body: Record<string, unknown> };

export function bnlApiKey() {
  const configured = (process.env.BNL_API_KEY ?? "").trim();
  if (process.env.VERCEL === "1" && (!configured || configured === PUBLIC_BNL_KEY)) return "";
  return configured || PUBLIC_BNL_KEY;
}

/** Compare API keys without leaking the expected value through a short-circuit compare. */
export function bnlKeyMatches(provided: string | null, expected = bnlApiKey()): boolean {
  if (!expected) return false;
  const a = createHash("sha256").update(provided ?? "").digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function validatePayload(p: Partial<BnlLearnerPayload>): string[] {
  const errors: string[] = [];
  if (p.schema !== "cidb-lms.bnl.learner.v1") errors.push("schema must be cidb-lms.bnl.learner.v1");
  if (!p.learnerNumber || !/^LMS-\d{4}-\d{5}$/.test(p.learnerNumber)) errors.push("learnerNumber must look like LMS-2026-00001");
  if (!p.consentReceipt) errors.push("consentReceipt is required: records are only accepted with consent");
  if (!p.logbook || typeof p.logbook.verifiedHours !== "number") errors.push("logbook.verifiedHours is required");
  return errors;
}

export async function bnlUpsert(payload: Partial<BnlLearnerPayload>, apiKey: string | null, gate?: { trusted?: boolean }): Promise<BnlResult> {
  if (!gate?.trusted && !bnlKeyMatches(apiKey)) return { status: 401, body: { error: "invalid_api_key" } };
  const errors = validatePayload(payload);
  if (errors.length) return { status: 422, body: { error: "validation_failed", details: errors } };
  const reference = "BNL-" + createHash("sha256").update(payload.learnerNumber!).digest("hex").slice(0, 10).toUpperCase();
  const existing = await prisma.bnlMockRecord.findUnique({ where: { learnerNumber: payload.learnerNumber! } });
  await prisma.bnlMockRecord.upsert({
    where: { learnerNumber: payload.learnerNumber! },
    create: { reference, learnerNumber: payload.learnerNumber!, payload: JSON.stringify(payload) },
    update: { payload: JSON.stringify(payload) },
  });
  return { status: existing ? 200 : 201, body: { reference, status: existing ? "updated" : "created", receivedAt: new Date().toISOString() } };
}

export async function bnlDelete(learnerNumber: string, apiKey: string | null, gate?: { trusted?: boolean }): Promise<BnlResult> {
  if (!gate?.trusted && !bnlKeyMatches(apiKey)) return { status: 401, body: { error: "invalid_api_key" } };
  const existing = await prisma.bnlMockRecord.findUnique({ where: { learnerNumber } });
  if (!existing) return { status: 404, body: { error: "not_found" } };
  await prisma.bnlMockRecord.delete({ where: { learnerNumber } });
  return { status: 200, body: { reference: existing.reference, status: "deleted", note: "Record erased after consent withdrawal (POPIA s11(2)(b))" } };
}

export async function bnlGet(learnerNumber: string, apiKey: string | null, gate?: { trusted?: boolean }): Promise<BnlResult> {
  if (!gate?.trusted && !bnlKeyMatches(apiKey)) return { status: 401, body: { error: "invalid_api_key" } };
  const r = await prisma.bnlMockRecord.findUnique({ where: { learnerNumber } });
  if (!r) return { status: 404, body: { error: "not_found" } };
  return { status: 200, body: { reference: r.reference, receivedAt: r.receivedAt, updatedAt: r.updatedAt, record: JSON.parse(r.payload) } };
}
