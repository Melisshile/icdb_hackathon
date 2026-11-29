import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, createSessionToken, handle, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { readJson, str } from "@/lib/http";
import { consumeOtp, normaliseContact } from "@/lib/otp";
import { ROLE_HOME, type Role } from "@/lib/constants";
import { audit } from "@/lib/audit";
import { isOtpAllowlisted } from "@/lib/messaging/otp-allowlist";

/** Passwordless sign-in with the one-time code (works on any phone, nothing to remember). */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ contact?: string; code?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  await consumeOtp(c.value, str(body.code, "Code"));
  const user = await prisma.user.findFirst({ where: c.kind === "email" ? { email: c.value } : { phone: c.value } });
  if (!user) throw new ApiError(404, "No account for that phone or email yet. Please register.");
  await audit(prisma, { actorId: user.id, action: "SIGN_IN", entityType: "User", entityId: user.id, detail: { method: "otp", channel: c.kind } });
  if (!isOtpAllowlisted(c.value)) {
    await prisma.integrationEvent.create({
      data: { system: "OTP", operation: "PROVEN", status: "ACCEPTED", request: "{}", response: JSON.stringify({ kind: c.kind }) },
    }).catch(() => undefined);
  }
  const res = NextResponse.json({ ok: true, home: ROLE_HOME[user.role as Role] });
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.id, user.sessionEpoch), sessionCookieOptions);
  return res;
});
