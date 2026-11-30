import { prisma } from "./db";
import { audit } from "./audit";
import { findContractorByCrs, gradeLabel, isValidCrs, RegisterError, type ContractorSummary } from "./integrations/cidb-register";

export type VerifyStatus = "VERIFIED" | "NOT_FOUND" | "DEMO" | "SAMPLE" | "INVALID" | "ERROR";
export type VerifyOutcome = {
  status: VerifyStatus;
  summary: ContractorSummary | null;
  source: string;
  warning?: string;
  /** Plain-language result for the screen. Always present. */
  message: string;
  tone: "good" | "warn" | "bad";
};

/** Fictional contractors from the hackathon seed. Their CRS numbers are made up, so the live register cannot find them. */
export const SAMPLE_CONTRACTOR_IDS = new Set(["c-ubuntu", "c-masakhane", "c-lebowa", "c-tdp"]);

export async function isSampleContractor(contractorId: string): Promise<boolean> {
  if (SAMPLE_CONTRACTOR_IDS.has(contractorId)) return true;
  return (await prisma.user.count({ where: { contractorId, demoPersona: true } })) > 0;
}

/** "7GB PE" -> grades [{ GB, 7 }], PE flag. Used only to label a sample contractor's grade on file as DEMO. */
export function sampleSummary(c: { id: string; name: string; crsNumber: string; cidbGrade: string; province: string }): ContractorSummary {
  const grades = [...c.cidbGrade.matchAll(/(\d)\s*([A-Z]{2})\b/g)].map((m) => ({ classOfWorks: m[2]!, grade: Number(m[1]), status: "Sample" }));
  return {
    registerId: `sample-${c.id}`,
    crsNumber: c.crsNumber,
    tradingAs: c.name,
    status: "Sample (not on the live register)",
    province: c.province,
    city: null,
    designation: c.cidbGrade,
    grades,
    highestGrade: grades.length ? Math.max(...grades.map((g) => g.grade)) : null,
    potentiallyEmerging: /\bPE\b/.test(c.cidbGrade),
    bbbeeStatus: null,
    enterpriseType: null,
    renewalDue: null,
    expires: null,
    sanctionFlag: false,
  };
}

function describe(s: ContractorSummary): string {
  return [s.tradingAs, s.status, s.designation].filter(Boolean).join(" - ");
}

const STORED_STATUS: Record<VerifyStatus, (s: ContractorSummary | null) => string> = {
  VERIFIED: (s) => s?.status ?? "Active",
  DEMO: (s) => `Demo: ${s?.status ?? ""}`.trim(),
  SAMPLE: () => "Sample: not on the live register",
  NOT_FOUND: () => "Not on register",
  INVALID: () => "Invalid CRS",
  ERROR: () => "Register unavailable",
};

const EVENT_STATUS: Record<VerifyStatus, string> = {
  VERIFIED: "ACCEPTED",
  DEMO: "SKIPPED",
  SAMPLE: "SKIPPED",
  NOT_FOUND: "NOT_FOUND", // a definite answer from the register, not a failed call
  INVALID: "REJECTED",
  ERROR: "FAILED",
};

/**
 * INT: check an LMS contractor against the cidb Register of Contractors by CRS number.
 * Only register facts are stored (status, designation, grades, PE flag, B-BBEE level, renewal date).
 * A match from the offline sample, or a fictional seed contractor, is labelled DEMO / SAMPLE and never counts as verified.
 * Every outcome is saved on the contractor and carries a plain-language message for the screen.
 */
export async function verifyContractor(
  contractorId: string,
  actorId: string | null,
  lookup: typeof findContractorByCrs = findContractorByCrs,
): Promise<VerifyOutcome> {
  const c = await prisma.contractor.findUnique({ where: { id: contractorId } });
  if (!c) throw new RegisterError(404, "Contractor not found.");
  const crs = c.crsNumber.trim();
  const sample = await isSampleContractor(c.id);
  let outcome: VerifyOutcome;
  if (!isValidCrs(crs)) {
    outcome = sample
      ? { status: "SAMPLE", summary: sampleSummary(c), source: "sample", message: `${c.name} is a sample contractor. Its number (${crs}) is not a cidb CRS number, so the grade on file (${c.cidbGrade}) is shown as DEMO.`, tone: "warn" }
      : { status: "INVALID", summary: null, source: "none", warning: "The CRS number on file is not a cidb CRS number (4-10 digits).", message: `The CRS number on file (${crs}) is not a cidb CRS number (4-10 digits). Correct it on the contractor record.`, tone: "bad" };
  } else {
    const r = await lookup(crs);
    const offline = r.warning ? " The live register did not answer, so the offline sample was used." : "";
    if (r.data && r.source !== "mock") {
      outcome = { status: "VERIFIED", summary: r.data, source: r.source, warning: r.warning, message: `Verified on the cidb register: ${describe(r.data)}.`, tone: "good" };
    } else if (r.data) {
      outcome = { status: "DEMO", summary: r.data, source: r.source, warning: r.warning, message: `Found in the offline sample: ${describe(r.data)}. This is not a verification.${offline}`, tone: "warn" };
    } else if (r.warning) {
      outcome = { status: "ERROR", summary: null, source: r.source, warning: r.warning, message: `The cidb register did not answer, so CRS ${crs} was not recorded as missing. Try again shortly.`, tone: "warn" };
    } else if (sample) {
      outcome = { status: "SAMPLE", summary: sampleSummary(c), source: "sample", warning: r.warning, message: `CRS ${crs} is a sample number and is not on the live cidb register. Showing the grade on file (${c.cidbGrade}) as DEMO.`, tone: "warn" };
    } else {
      outcome = { status: "NOT_FOUND", summary: null, source: r.source, message: `CRS ${crs} is not on the cidb Register of Contractors. Check the number with the contractor or cidb.`, tone: "bad" };
    }
  }
  const s = outcome.summary;
  await prisma.contractor.update({
    where: { id: c.id },
    data: {
      registerCheckedAt: new Date(),
      registerSource: outcome.source,
      registerStatus: STORED_STATUS[outcome.status](s),
      registerDesignation: outcome.status === "VERIFIED" || outcome.status === "DEMO" || outcome.status === "SAMPLE" ? (s?.designation ?? null) : null,
      ...(s && outcome.status === "VERIFIED"
        ? {
            registerId: s.registerId,
            registerGrades: JSON.stringify(s.grades),
            potentiallyEmerging: s.potentiallyEmerging,
            bbbeeStatus: s.bbbeeStatus,
            registerRenewalDue: s.renewalDue ? new Date(s.renewalDue) : null,
            cidbGrade: gradeLabel(s) ?? c.cidbGrade,
          }
        : {}),
    },
  });
  const ev = await prisma.integrationEvent.create({
    data: {
      system: "CIDB_RCD",
      operation: "VERIFY_CONTRACTOR",
      status: eventStatus(outcome),
      reference: s?.crsNumber ?? crs,
      httpStatus: outcome.status === "VERIFIED" ? 200 : outcome.status === "NOT_FOUND" ? 404 : outcome.status === "ERROR" ? 503 : null,
      request: JSON.stringify({ crsNumber: crs }),
      response: JSON.stringify({ status: outcome.status, source: outcome.source, warning: outcome.warning ?? null, contractor: s }),
    },
  });
  await audit(prisma, { actorId, action: "REGISTER_CHECKED", entityType: "Contractor", entityId: c.id, detail: { system: "cidb RCD", crsNumber: crs, status: outcome.status, source: outcome.source, event: ev.id } });
  return outcome;
}

/** A register that did not answer at all is a failed call, even when a sample fallback was shown. */
function eventStatus(o: VerifyOutcome): string {
  if (o.warning && o.status !== "VERIFIED" && o.source === "mock") return "FAILED";
  return EVENT_STATUS[o.status];
}
