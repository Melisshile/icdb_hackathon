import { prisma } from "@/lib/db";
import { handle, isDemoMode } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { issueOtp, normaliseContact } from "@/lib/otp";

/** REG-1: send a one-time code to a phone (SMS) or email. In demo mode the code is returned on screen. */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ contact?: string; purpose?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  const existing = await prisma.user.findFirst({ where: c.kind === "email" ? { email: c.value } : { phone: c.value } });
  const code = await issueOtp(c.value);
  return ok({ contact: c.value, kind: c.kind, exists: !!existing, demoCode: isDemoMode() ? code : undefined, message: c.kind === "phone" ? "SMS sent (simulated)" : "Email sent (simulated)" });
});
