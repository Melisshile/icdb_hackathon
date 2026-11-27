import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, createSessionToken, handle, isDemoEnabled, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { cookieValue, DEMO_GATE_COOKIE, demoAccessGranted } from "@/lib/session-token";
import { readJson, str } from "@/lib/http";
import { ROLE_HOME, type Role } from "@/lib/constants";
import { audit } from "@/lib/audit";
import { demoAccounts } from "@/lib/demo";

/** One-click sign-in for sample personas. Real accounts are rejected. Close it with DEMO_ENABLED=false. */
export const POST = handle(async (req: Request) => {
  if (!isDemoEnabled()) throw new ApiError(403, "The demo is turned off.");
  if (!demoAccessGranted(cookieValue(req.headers.get("cookie"), DEMO_GATE_COOKIE))) throw new ApiError(403, "Enter the demo gate first.");
  const body = await readJson<{ userId?: string }>(req);
  const user = await prisma.user.findUnique({ where: { id: str(body.userId, "userId") } });
  if (!user || !user.demoPersona) throw new ApiError(404, "Demo account not found.");
  const allowed = new Set((await demoAccounts()).map((account) => account.id));
  if (!allowed.has(user.id)) throw new ApiError(403, "Demo sign-in is only available for the listed demo accounts.");
  await audit(prisma, { actorId: user.id, action: "SIGN_IN", entityType: "User", entityId: user.id, detail: { method: "demo" } });
  const res = NextResponse.json({ ok: true, home: ROLE_HOME[user.role as Role], role: user.role });
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.id, user.sessionEpoch), sessionCookieOptions);
  return res;
});
