import { prisma } from "@/lib/db";
import { ApiError, handle, revealOtpCode } from "@/lib/auth";
import { ok, readJson, str } from "@/lib/http";
import { assertOtpQuota, createOtpCode, normaliseContact, storeOtp } from "@/lib/otp";
import { demoOtpDecision, otpIpCap, otpIssueCap, type DemoOtpDecision } from "@/lib/demo-otp";
import { deliveryFailureMessage, otpProviderConfigured, OtpDeliveryError, sendOtp } from "@/lib/messaging/send-otp";
import { allowRate, clientIp } from "@/lib/rate-limit";
import { cookieValue, DEMO_GATE_COOKIE, demoAccessGranted } from "@/lib/session-token";

/** Status only. The contact and the code never go into the log. */
async function logDeliveryFailure(err: OtpDeliveryError) {
  console.error("otp_delivery_failed", err.reason, err.smtpCode, err.responseCode);
  try {
    await prisma.integrationEvent.create({
      data: {
        system: "OTP",
        operation: "SEND",
        status: "FAILED",
        httpStatus: err.httpStatus,
        request: "{}",
        response: JSON.stringify({ httpStatus: err.httpStatus, reason: err.reason, smtpCode: err.smtpCode, responseCode: err.responseCode }),
      },
    });
  } catch {
    console.error("otp_delivery_log_failed", err.reason);
  }
}

async function deliverOtp(kind: "phone" | "email", to: string, code: string, demo: DemoOtpDecision): Promise<{ show: boolean; message: string }> {
  if (otpProviderConfigured(kind)) {
    try {
      const sent = await sendOtp({ to, kind, code });
      const channel = sent.channel;
      await prisma.integrationEvent.create({
        data: { system: "OTP", operation: "SEND", status: "ACCEPTED", reference: sent.reference, httpStatus: 200, request: "{}", response: JSON.stringify({ channel }) },
      }).catch(() => undefined);
      return {
        show: demo.show,
        message: demo.show
          ? `Code sent by ${channel}. This sample contact also shows it here.`
          : channel === "email"
            ? "Code sent by email. Check the inbox and the spam folder."
            : `Code sent by ${channel}`,
      };
    } catch (err) {
      const failure = err instanceof OtpDeliveryError ? err : new OtpDeliveryError(503);
      await logDeliveryFailure(failure);
      if (!demo.show) throw new ApiError(503, deliveryFailureMessage(kind, failure.reason));
    }
  }
  if (demo.show) return { show: true, message: "Sample contact: your code is shown here" };
  if (demo.demoContact && !demo.show) {
    // A sample address without the room passphrase, or a privileged sample account. No code, no delivery attempt.
    throw new ApiError(
      403,
      demo.reason === "privileged"
        ? "This sample account signs in from the demo page, not with a code."
        : "Sample (.demo) contacts work after the room passphrase is entered on the demo page.",
    );
  }
  if (revealOtpCode()) return { show: true, message: "Your code is shown here" };
  await logDeliveryFailure(new OtpDeliveryError(503, "unconfigured"));
  throw new ApiError(
    503,
    kind === "email"
      ? "An email code cannot be sent yet. Set EMAIL_PROVIDER=gmail, SMTP_USER to that Gmail address, and SMTP_PASS to a Google App Password. Or use a South African cellphone."
      : "A message provider is not connected, so a code cannot be sent.",
  );
}

/**
 * REG-1: one-time code by phone or email. The row is stored only after delivery succeeds.
 * The response is the same whether or not an account exists (no account enumeration).
 */
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ contact?: string; purpose?: string }>(req);
  const c = normaliseContact(str(body.contact, "Phone or email"));
  const existing = await prisma.user.findFirst({ where: c.kind === "email" ? { email: c.value } : { phone: c.value }, select: { role: true, demoPersona: true } });
  const gateOpen = demoAccessGranted(cookieValue(req.headers.get("cookie"), DEMO_GATE_COOKIE));
  const demo = demoOtpDecision({ contact: c.value, gateOpen, user: existing });
  const demoQuota = demo.show;
  if (!allowRate(`otp:${demoQuota ? "demo:" : ""}${clientIp(req)}`, otpIpCap(demoQuota), 60_000)) throw new ApiError(429, "Too many codes from this network. Wait a minute and try again.");
  await assertOtpQuota(c.value, otpIssueCap(demoQuota));
  const code = createOtpCode();
  const sent = await deliverOtp(c.kind, c.value, code, demo);
  await storeOtp(c.value, code);
  return ok({ contact: c.value, kind: c.kind, demoCode: sent.show ? code : undefined, message: sent.message });
});
