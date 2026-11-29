import { ApiError, getSessionUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { drainOutbox } from "@/lib/outbox";

async function run(req: Request) {
  const expected = process.env.CRON_SECRET ?? "";
  const bearer = expected.length > 0 && req.headers.get("authorization") === `Bearer ${expected}`;
  const user = await getSessionUser();
  if (!bearer && user?.role !== "ADMIN") throw new ApiError(401, "Please sign in first.");
  return ok(await drainOutbox());
}

/** Vercel Cron calls GET. An administrator can also POST from the integration screen. */
export const GET = handle(run);
export const POST = handle(run);
