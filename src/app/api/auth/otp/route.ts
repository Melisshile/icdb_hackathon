import { prisma } from "@/lib/db";
import { ApiError, handle, revealOtpCode } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { issueOtp, normaliseContact } from "@/lib/otp";

async function deliverOtp(kind: "phone" | "email", to: string, code: string): Promise<{ show: boolean; message: string }> {
  const channel = kind === "phone" ? "SMS" : "email";
  const webhook = process.env.OTP_WEBHOOK_URL;
  if (webhook) {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OTP_WEBHOOK_SECRET ?? ""}` },
      body: JSON.stringify({ to, kind, code }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new ApiError(503, "The code could not be sent. Try again shortly.");
    return { show: false, message: `Code sent by ${channel}` };
  }
  if (revealOtpCode()) return { show: true, message: `${channel} is not connected on this laptop, so your code is shown here` };
  throw new ApiError(503, "A message provider is not connected, so a code cannot be sent.");
}

/** REG-1: one-time code by phone or email. The code is not returned on a hosted site. */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ contact?: string; purpose?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  const existing = await prisma.user.findFirst({ where: c.kind === "email" ? { email: c.value } : { phone: c.value } });
  const code = await issueOtp(c.value);
  const sent = await deliverOtp(c.kind, c.value, code);
  return ok({ contact: c.value, kind: c.kind, exists: !!existing, demoCode: sent.show ? code : undefined, message: sent.message });
});
