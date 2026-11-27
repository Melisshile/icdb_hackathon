import { prisma } from "@/lib/db";
import { handle, revealOtpCode } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { issueOtp, normaliseContact } from "@/lib/otp";

/**
 * REG-1: one-time code by phone or email.
 * Until SMS_PROVIDER or EMAIL_PROVIDER is set, the code is returned so real
 * registration works before a sender is connected. The check itself is the production path.
 */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ contact?: string; purpose?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  const existing = await prisma.user.findFirst({ where: c.kind === "email" ? { email: c.value } : { phone: c.value } });
  const code = await issueOtp(c.value);
  const shown = revealOtpCode();
  const channel = c.kind === "phone" ? "SMS" : "email";
  return ok({
    contact: c.value,
    kind: c.kind,
    exists: !!existing,
    demoCode: shown ? code : undefined,
    message: shown ? `${channel} is not connected yet, so your code is shown here` : `Code sent by ${channel}`,
  });
});
