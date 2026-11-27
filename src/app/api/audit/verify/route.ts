import { apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { verifyAuditChain } from "@/lib/audit";

/** Recomputes every hash in the chain; any edited or deleted row breaks it. */
export const GET = handle(async () => {
  await apiUser(["ADMIN"]);
  return ok(await verifyAuditChain());
});
