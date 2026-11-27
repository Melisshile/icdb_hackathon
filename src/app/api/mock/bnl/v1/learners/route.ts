import { NextResponse } from "next/server";
import { bnlUpsert } from "@/lib/bnl-mock";

/** Mock CBE BNL API: POST /api/mock/bnl/v1/learners (x-api-key required). See /api/openapi. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const r = await bnlUpsert(body, req.headers.get("x-api-key"));
  return NextResponse.json(r.body, { status: r.status });
}
