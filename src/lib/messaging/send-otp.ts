export class OtpDeliveryError extends Error {
  constructor(public httpStatus: number) {
    super("otp_delivery_failed");
  }
}

type Input = { to: string; kind: "phone" | "email"; code: string };

function twilioReady(): boolean {
  return process.env.SMS_PROVIDER === "twilio" && Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
}

function smtpReady(env: NodeJS.ProcessEnv = process.env): boolean {
  const provider = (env.EMAIL_PROVIDER ?? "").trim().toLowerCase();
  if (provider === "sendgrid") return false;
  return Boolean((env.SMTP_HOST ?? "").trim() && (env.SMTP_USER ?? "").trim() && (env.SMTP_PASS ?? "").trim());
}

function sendGridReady(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean((env.SENDGRID_API_KEY ?? "").trim() && (env.EMAIL_FROM ?? env.SMTP_USER ?? "").trim());
}

/** True when an email code can be delivered. SMTP host, user and password are enough; EMAIL_PROVIDER is optional. */
export function emailDeliveryReady(env: NodeJS.ProcessEnv = process.env): boolean {
  return smtpReady(env) || sendGridReady(env);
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
  const { setDefaultResultOrder } = await import("node:dns");
  setDefaultResultOrder("ipv4first");
  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 8000,
    socketTimeout: 8000,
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

async function sendSendGrid(input: Input) {
  const from = (process.env.EMAIL_FROM || process.env.SMTP_USER || "").trim();
  let res: Response;
  try {
    res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: input.to }] }],
        from: { email: from, name: "cidb LMS" },
        subject: "Your cidb LMS code",
        content: [{ type: "text/plain", value: `Your cidb LMS code is ${input.code}. It expires in 10 minutes.` }],
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new OtpDeliveryError(503);
  }
  if (!res.ok) throw new OtpDeliveryError(res.status);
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
  if (input.kind === "email" && sendGridReady()) {
    await sendSendGrid(input);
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
  if (kind === "email" && emailDeliveryReady()) return true;
  return Boolean(process.env.OTP_WEBHOOK_URL);
}
