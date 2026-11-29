export class OtpDeliveryError extends Error {
  constructor(public httpStatus: number) {
    super("otp_delivery_failed");
  }
}

type Input = { to: string; kind: "phone" | "email"; code: string };

function twilioReady(): boolean {
  return process.env.SMS_PROVIDER === "twilio" && Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
}

function smtpReady(): boolean {
  return Boolean(process.env.EMAIL_PROVIDER && process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

async function sendTwilio(input: Input): Promise<string | null> {
  const sid = process.env.TWILIO_ACCOUNT_SID ?? "";
  const token = process.env.TWILIO_AUTH_TOKEN ?? "";
  const from = process.env.TWILIO_PHONE_NUMBER ?? "";
  const body = new URLSearchParams({
    To: input.to,
    From: from,
    Body: `Your cidb LMS code is ${input.code}. It expires in 10 minutes.`,
  });
  let res: Response;
  try {
    res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body,
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new OtpDeliveryError(503);
  }
  if (!res.ok) throw new OtpDeliveryError(res.status);
  const payload = (await res.json().catch(() => null)) as { sid?: unknown } | null;
  const messageSid = payload && typeof payload.sid === "string" ? payload.sid : "";
  return /^SM[0-9a-f]{32}$/i.test(messageSid) ? messageSid : null;
}

async function sendSmtp(input: Input) {
  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  try {
    await transport.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to: input.to,
      subject: "Your cidb LMS code",
      text: `Your cidb LMS code is ${input.code}. It expires in 10 minutes.`,
    });
  } catch {
    throw new OtpDeliveryError(503);
  }
}

async function sendWebhook(input: Input) {
  const webhook = process.env.OTP_WEBHOOK_URL;
  if (!webhook) throw new OtpDeliveryError(503);
  let res: Response;
  try {
    res = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OTP_WEBHOOK_SECRET ?? ""}` },
      body: JSON.stringify({ to: input.to, kind: input.kind, code: input.code }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new OtpDeliveryError(503);
  }
  if (!res.ok) throw new OtpDeliveryError(res.status);
}

/** Send a one-time code. Throws OtpDeliveryError with an HTTP status and no contact or code in the message. */
export async function sendOtp(input: Input): Promise<{ channel: "SMS" | "email"; reference: string | null }> {
  if (input.kind === "phone" && twilioReady()) {
    return { channel: "SMS", reference: await sendTwilio(input) };
  }
  if (input.kind === "email" && smtpReady()) {
    await sendSmtp(input);
    return { channel: "email", reference: null };
  }
  if (process.env.OTP_WEBHOOK_URL) {
    await sendWebhook(input);
    return { channel: input.kind === "phone" ? "SMS" : "email", reference: null };
  }
  throw new OtpDeliveryError(503);
}

export function otpProviderConfigured(kind: "phone" | "email"): boolean {
  if (kind === "phone" && twilioReady()) return true;
  if (kind === "email" && smtpReady()) return true;
  return Boolean(process.env.OTP_WEBHOOK_URL);
}
