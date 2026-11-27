import { NextResponse } from "next/server";
import { ApiError, handle, isDemoEnabled } from "@/lib/auth";
import { readJson, str } from "@/lib/http";
import { DEMO_GATE_COOKIE, demoGateToken, sessionCookieOptions } from "@/lib/session-token";

/** Checks the room passphrase that opens /demo on a hosted site. */
export const POST = handle(async (req: Request) => {
  if (!isDemoEnabled()) throw new ApiError(403, "The demo is turned off.");
  const gate = process.env.DEMO_GATE;
  if (!gate) return NextResponse.json({ ok: true, open: true });
  const body = await readJson<{ key?: string }>(req);
  const key = str(body.key, "Demo gate");
  if (key !== gate) throw new ApiError(403, "That demo gate is not right.");
  const res = NextResponse.json({ ok: true, open: true });
  res.cookies.set(DEMO_GATE_COOKIE, demoGateToken(gate), sessionCookieOptions);
  return res;
});
