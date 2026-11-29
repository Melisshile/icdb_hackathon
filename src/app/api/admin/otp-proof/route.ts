import { prisma } from "@/lib/db";
import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { assertOtpQuota, consumeOtp, createOtpCode, normaliseContact, storeOtp } from "@/lib/otp";
import { otpProviderConfigured, sendOtp } from "@/lib/messaging/send-otp";
import { allowRate } from "@/lib/rate-limit";

/**
 * Proves a real phone or inbox can receive a code.
 * The response never includes the code or the provider reply.
 */
export const POST = handle(async (req: Request) => {
  const admin = await apiUser(["ADMIN"]);
  const body = await readJson<{ action?: string; contact?: string; code?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  if (body.action === "confirm") {
    await consumeOtp(c.value, str(body.code, "Code"));
    await prisma.integrationEvent.create({
      data: { system: "OTP", operation: "PROVEN", status: "ACCEPTED", request: "{}", response: JSON.stringify({ kind: c.kind }) },
    });
    return ok({ proven: true, kind: c.kind });
  }
  if (!otpProviderConfigured(c.kind)) throw new ApiError(503, "No message provider is connected for that contact.");
  if (!allowRate(`otp-proof:${admin.id}`, 5, 60_000)) throw new ApiError(429, "Too many proof messages. Wait a minute and try again.");
  await assertOtpQuota(c.value);
  const code = createOtpCode();
  const sent = await sendOtp({ to: c.value, kind: c.kind, code });
  await storeOtp(c.value, code);
  await prisma.integrationEvent.create({
    data: {
      system: "OTP",
      operation: "SEND",
      status: "ACCEPTED",
      reference: sent.reference,
      httpStatus: 200,
      request: "{}",
      response: JSON.stringify({ channel: sent.channel }),
    },
  });
  return ok({ sent: true, channel: sent.channel });
});
