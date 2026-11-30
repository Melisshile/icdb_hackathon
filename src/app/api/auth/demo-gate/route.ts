import { NextResponse } from "next/server";
import { ApiError, handle, isDemoEnabled } from "@/lib/auth";
import { readJson, str } from "@/lib/http";
import { allowRate, clientIp } from "@/lib/rate-limit";
import { DEMO_GATE_COOKIE, demoGateMatches, demoGateToken, sessionCookieOptions } from "@/lib/session-token";

/**
 * Checks the room passphrase that opens /demo on a hosted site.
 * The passphrase lives only in the DEMO_GATE environment variable (at least 12 characters on Vercel).
 */
export const POST = handle(async (req: Request) => {
  if (!isDemoEnabled()) throw new ApiError(403, "The demo is not open yet.");
  const gate = process.env.DEMO_GATE;
  if (!gate) return NextResponse.json({ ok: true, open: true });
  if (!allowRate(`demo-gate:${clientIp(req)}`, 10, 60_000)) throw new ApiError(429, "Too many tries. Wait a minute and try again.");
  const body = await readJson<{ key?: string }>(req);
  const key = str(body.key, "Room passphrase", { max: 200 });
  if (!demoGateMatches(key, gate)) throw new ApiError(403, "That passphrase is not right. Ask the Team MHILE presenter for it.");
  const res = NextResponse.json({ ok: true, open: true });
  res.cookies.set(DEMO_GATE_COOKIE, demoGateToken(gate), sessionCookieOptions);
  return res;
});
