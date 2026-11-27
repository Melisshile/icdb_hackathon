import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, createSessionToken, handle, isDemoMode, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { readJson, str } from "@/lib/http";
import { ROLE_HOME, type Role } from "@/lib/constants";
import { audit } from "@/lib/audit";
import { demoAccounts } from "@/lib/demo";

/** Demo-only one-click sign in / role switcher (disabled when DEMO_MODE=false). */
export const POST = handle(async (req: Request) => {
  if (!isDemoMode()) throw new ApiError(403, "Demo sign-in is disabled.");
  const body = await readJson<{ userId?: string }>(req);
  const user = await prisma.user.findUnique({ where: { id: str(body.userId, "userId") } });
  if (!user) throw new ApiError(404, "Demo account not found.");
  const allowed = new Set((await demoAccounts()).map((account) => account.id));
  if (!allowed.has(user.id)) throw new ApiError(403, "Demo sign-in is only available for the listed demo accounts.");
  await audit(prisma, { actorId: user.id, action: "SIGN_IN", entityType: "User", entityId: user.id, detail: { method: "demo" } });
  const res = NextResponse.json({ ok: true, home: ROLE_HOME[user.role as Role], role: user.role });
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.id), sessionCookieOptions);
  return res;
});
