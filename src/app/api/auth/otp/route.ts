import { prisma } from "@/lib/db";
import { ApiError, handle, revealOtpCode } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { assertOtpQuota, createOtpCode, normaliseContact, storeOtp } from "@/lib/otp";
import { isOtpAllowlisted } from "@/lib/messaging/otp-allowlist";
import { otpProviderConfigured, OtpDeliveryError, sendOtp } from "@/lib/messaging/send-otp";
import { allowRate, clientIp } from "@/lib/rate-limit";

/** Status only. The contact and the code never go into the log. */
async function logDeliveryFailure(httpStatus: number) {
  try {
    await prisma.integrationEvent.create({
      data: {
        system: "OTP",
        operation: "SEND",
        status: "FAILED",
        httpStatus,
        request: "{}",
        response: JSON.stringify({ httpStatus }),
      },
    });
  } catch {
    console.error("otp_delivery_failed", httpStatus);
  }
}

async function deliverOtp(kind: "phone" | "email", to: string, code: string): Promise<{ show: boolean; message: string }> {
  const allow = isOtpAllowlisted(to);
  if (otpProviderConfigured(kind)) {
    try {
      const sent = await sendOtp({ to, kind, code });
      const channel = sent.channel;
      await prisma.integrationEvent.create({
        data: { system: "OTP", operation: "SEND", status: "ACCEPTED", reference: sent.reference, httpStatus: 200, request: "{}", response: JSON.stringify({ channel }) },
      }).catch(() => undefined);
      return {
        show: allow,
        message: allow ? `Code sent by ${channel}. This demo contact also shows it here.` : `Code sent by ${channel}`,
      };
    } catch (err) {
      const status = err instanceof OtpDeliveryError ? err.httpStatus : 503;
      await logDeliveryFailure(status);
      if (!allow) throw new ApiError(503, "The code could not be sent. Try again shortly.");
    }
  }
  if (allow || revealOtpCode(to)) {
    return { show: true, message: "Your code is shown here" };
  }
  await logDeliveryFailure(503);
  throw new ApiError(503, "A message provider is not connected, so a code cannot be sent.");
}

/** REG-1: one-time code by phone or email. The row is stored only after delivery succeeds. */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ contact?: string; purpose?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  if (!allowRate(`otp:${clientIp(req)}`, 5, 60_000)) throw new ApiError(429, "Too many codes from this network. Wait a minute and try again.");
  await assertOtpQuota(c.value);
  const code = createOtpCode();
  const existing = await prisma.user.findFirst({ where: c.kind === "email" ? { email: c.value } : { phone: c.value } });
  const sent = await deliverOtp(c.kind, c.value, code);
  await storeOtp(c.value, code);
  return ok({ contact: c.value, kind: c.kind, exists: !!existing, demoCode: sent.show ? code : undefined, message: sent.message });
});
