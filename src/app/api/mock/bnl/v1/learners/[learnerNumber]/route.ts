import { NextResponse } from "next/server";
import { bnlDelete, bnlGet } from "@/lib/bnl-mock";

type Ctx = { params: Promise<{ learnerNumber: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { learnerNumber } = await ctx.params;
  const r = await bnlGet(learnerNumber, req.headers.get("x-api-key"));
  return NextResponse.json(r.body, { status: r.status });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { learnerNumber } = await ctx.params;
  const r = await bnlDelete(learnerNumber, req.headers.get("x-api-key"));
  return NextResponse.json(r.body, { status: r.status });
}
