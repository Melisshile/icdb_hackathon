import { prisma } from "@/lib/db";
import { apiUser, handle } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { ok } from "@/lib/http";

/** Records a POPIA deletion or correction request. It does not erase the training record by itself. */
export const POST = handle(async () => {
  const u = await apiUser();
  await audit(prisma, {
    actorId: u.id,
    action: "DELETION_REQUESTED",
    entityType: "User",
    entityId: u.id,
    detail: { note: "The person asked for deletion or correction. The row is kept until an administrator acts." },
  });
  return ok({ received: true, message: "Your request is recorded. An administrator must confirm it before any record is removed." });
});
