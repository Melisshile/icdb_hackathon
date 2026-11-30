import { prisma } from "./db";
import { audit } from "./audit";
import { findContractorByCrs, gradeLabel, isValidCrs, RegisterError, type ContractorSummary } from "./integrations/cidb-register";

export type VerifyOutcome = { status: "VERIFIED" | "NOT_FOUND" | "DEMO" | "INVALID"; summary: ContractorSummary | null; source: string; warning?: string };

/**
 * INT: check an LMS contractor against the cidb Register of Contractors by CRS number.
 * Only register facts are stored (status, designation, grades, PE flag, B-BBEE level, renewal date).
 * A match from the offline sample is labelled DEMO and never counts as verified.
 */
export async function verifyContractor(contractorId: string, actorId: string | null): Promise<VerifyOutcome> {
  const c = await prisma.contractor.findUnique({ where: { id: contractorId } });
  if (!c) throw new RegisterError(404, "Contractor not found.");
  const crs = c.crsNumber.trim();
  let outcome: VerifyOutcome;
  if (!isValidCrs(crs)) {
    outcome = { status: "INVALID", summary: null, source: "none", warning: "The CRS number on file is not a cidb CRS number (4-10 digits)." };
  } else {
    const r = await findContractorByCrs(crs);
    outcome = r.data
      ? { status: r.source === "mock" ? "DEMO" : "VERIFIED", summary: r.data, source: r.source, warning: r.warning }
      : { status: "NOT_FOUND", summary: null, source: r.source, warning: r.warning };
  }
  const s = outcome.summary;
  await prisma.contractor.update({
    where: { id: c.id },
    data: {
      registerCheckedAt: new Date(),
      registerSource: outcome.source,
      registerStatus: outcome.status === "VERIFIED" ? (s?.status ?? null) : outcome.status === "DEMO" ? `Demo: ${s?.status ?? ""}` : outcome.status === "NOT_FOUND" ? "Not on register" : "Invalid CRS",
      ...(s && outcome.status === "VERIFIED"
        ? {
            registerId: s.registerId,
            registerDesignation: s.designation,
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
      status: outcome.status === "VERIFIED" ? "ACCEPTED" : outcome.status === "DEMO" ? "SKIPPED" : "FAILED",
      reference: s?.crsNumber ?? crs,
      httpStatus: outcome.status === "VERIFIED" ? 200 : outcome.status === "NOT_FOUND" ? 404 : null,
      request: JSON.stringify({ crsNumber: crs }),
      response: JSON.stringify({ status: outcome.status, source: outcome.source, warning: outcome.warning ?? null, contractor: s }),
    },
  });
  await audit(prisma, { actorId, action: "REGISTER_CHECKED", entityType: "Contractor", entityId: c.id, detail: { system: "cidb RCD", crsNumber: crs, status: outcome.status, source: outcome.source, event: ev.id } });
  return outcome;
}
