import { prisma } from "@/lib/db";
import { ok } from "@/lib/http";

export async function GET() {
  const [users, entries] = await Promise.all([prisma.user.count(), prisma.logbookEntry.count()]);
  return ok({ status: "ok", app: "cidb LMS prototype (Team MHILE)", db: "connected", users, entries, time: new Date().toISOString() });
}
