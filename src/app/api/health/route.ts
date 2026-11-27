import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ok } from "@/lib/http";

/** Liveness only. Counts of people and entries are not public. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({ status: "ok", app: "cidb LMS prototype (Team MHILE)", db: "connected", time: new Date().toISOString() });
  } catch {
    return NextResponse.json({ status: "error", app: "cidb LMS prototype (Team MHILE)", db: "unavailable" }, { status: 503 });
  }
}
