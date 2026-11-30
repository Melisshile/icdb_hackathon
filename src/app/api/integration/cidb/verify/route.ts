import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { allowRate } from "@/lib/rate-limit";
import { verifyContractor } from "@/lib/cidb-verify";
import { RegisterError } from "@/lib/integrations/cidb-register";

/** Check a contractor against the cidb Register of Contractors. Admins: any contractor. Contractors: their own. */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["ADMIN", "CONTRACTOR"], req);
  if (!allowRate(`cidb-verify:${u.id}`, 10, 60_000)) throw new ApiError(429, "Too many checks. Wait a minute and try again.");
  const b = await readJson<{ contractorId?: string }>(req).catch(() => ({}) as { contractorId?: string });
  const contractorId = u.role === "ADMIN" ? str(b.contractorId, "contractorId", { max: 64 }) : u.contractorId;
  if (!contractorId) throw new ApiError(403, "Your account is not linked to a contractor.");
  try {
    // Every definite answer (verified, sample, not on the register, invalid number) is a 200 with a readable message.
    // The screen shows `message`; `status` and `tone` say how to colour it.
    const r = await verifyContractor(contractorId, u.id);
    return ok(r);
  } catch (e) {
    if (e instanceof RegisterError) throw new ApiError(e.status, e.message);
    throw e;
  }
});
