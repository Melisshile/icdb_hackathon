export type OtpFailReason = "auth" | "timeout" | "refused" | "unconfigured";

export class OtpDeliveryError extends Error {
  constructor(
    public httpStatus: number,
    public reason: OtpFailReason = "refused",
    public smtpCode: string | null = null,
    public responseCode: number | null = null,
  ) {
    super("otp_delivery_failed");
  }
}

type Input = { to: string; kind: "phone" | "email"; code: string };

export type SmtpAccount = {
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  user: string;
  pass: string;
  from: string;
  gmail: boolean;
};

type Mailer = {
  createTransport: (options: Record<string, unknown>) => {
    sendMail: (mail: Record<string, unknown>) => Promise<unknown>;
    close: () => void;
  };
};

function clean(value: string | undefined): string {
  return (value ?? "").trim().replace(/^['"]|['"]$/g, "");
}

function addressOf(value: string): string {
  const wrapped = value.match(/<([^<>]+)>/);
  return (wrapped?.[1] ?? value).trim().toLowerCase();
}

/**
 * Gmail on the hosted site: port 465 with TLS from the first byte.
 * Port 587 waits for a plain greeting, and that wait runs out the function limit before a code is sent.
 * A Google App Password is shown in groups of four; the spaces are not part of the password.
 */
export function resolveSmtpAccount(env: NodeJS.ProcessEnv = process.env): SmtpAccount | null {
  const provider = clean(env.EMAIL_PROVIDER).toLowerCase();
  if (provider === "sendgrid") return null;
  const gmailProvider = provider === "gmail" || provider === "google";
  let host = clean(env.SMTP_HOST).replace(/^https?:\/\//i, "").replace(/\/.*$/, "").replace(/:\d+$/, "").toLowerCase();
  const user = addressOf(clean(env.EMAIL_USER) || clean(env.SMTP_USER) || (gmailProvider ? clean(env.EMAIL_FROM) : ""));
  const passRaw = clean(env.EMAIL_PASS) || clean(env.SMTP_PASS);
  const gmailHost = host === "gmail" || host === "google" || host.endsWith(".gmail.com") || host.endsWith(".googlemail.com") || host === "smtp.gmail.com";
  const gmailUser = /@(gmail|googlemail)\.com$/.test(user);
  const gmail = gmailProvider || gmailHost || (gmailUser && host === "");
  if (gmail) host = "smtp.gmail.com";
  const pass = gmail ? passRaw.replace(/\s+/g, "") : passRaw;
  if (!host || !user.includes("@") || !pass) return null;
  const requested = Number(clean(env.SMTP_PORT));
  const port = gmail ? 465 : Number.isFinite(requested) && requested > 0 ? requested : 587;
  const secure = port === 465;
  const fromAddress = gmail ? user : addressOf(clean(env.EMAIL_FROM) || user);
  return { host, port, secure, requireTLS: !secure, user, pass, from: `cidb LMS <${fromAddress}>`, gmail };
}

/** True when an email code can be delivered. Gmail needs the address and an App Password; SMTP_HOST may stay empty. */
export function emailDeliveryReady(env: NodeJS.ProcessEnv = process.env): boolean {
  return resolveSmtpAccount(env) !== null || sendGridReady(env);
}

export function deliveryFailureMessage(kind: "phone" | "email", reason: OtpFailReason): string {
  if (kind === "email" && reason === "auth") {
    return "Gmail refused the mailbox login, so the code was not sent. EMAIL_PASS (or SMTP_PASS) must be a Google App Password: 16 letters, not the normal Gmail password.";
  }
  if (reason === "timeout") return "The message service did not answer, so the code was not sent. Try again shortly.";
  if (kind === "email") return "The code could not be sent by email. Try again shortly, or use a South African cellphone.";
  return "The code could not be sent. Try again shortly.";
}

export function deliveryError(err: unknown): OtpDeliveryError {
  const code = err && typeof err === "object" && "code" in err && typeof err.code === "string" ? err.code : null;
  const responseCode = err && typeof err === "object" && "responseCode" in err && typeof err.responseCode === "number" ? err.responseCode : null;
  const auth = code === "EAUTH" || responseCode === 534 || responseCode === 535;
  const timeout = code === "ETIMEDOUT" || code === "ECONNECTION" || code === "ESOCKET" || code === "EDNS" || code === "EAI_AGAIN";
  return new OtpDeliveryError(503, auth ? "auth" : timeout ? "timeout" : "refused", code, responseCode);
}

/** Nodemailer is CommonJS. Next's import can put createTransport on the module or on its default. */
export function mailerFromModule(mod: unknown): Mailer {
  const record = mod as { createTransport?: unknown; default?: { createTransport?: unknown } };
  const api = typeof record.createTransport === "function" ? record : record.default;
  if (!api || typeof api.createTransport !== "function") throw new OtpDeliveryError(503, "refused");
  return api as Mailer;
}

function twilioReady(): boolean {
  return process.env.SMS_PROVIDER === "twilio" && Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
}

function sendGridReady(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(clean(env.SENDGRID_API_KEY) && (clean(env.EMAIL_FROM) || clean(env.EMAIL_USER) || clean(env.SMTP_USER)));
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
    throw new OtpDeliveryError(503, "timeout");
  }
  if (!res.ok) throw new OtpDeliveryError(res.status === 401 ? 503 : res.status, res.status === 401 ? "auth" : "refused");
  const payload = (await res.json().catch(() => null)) as { sid?: unknown } | null;
  const messageSid = payload && typeof payload.sid === "string" ? payload.sid : "";
  return /^SM[0-9a-f]{32}$/i.test(messageSid) ? messageSid : null;
}

async function sendSmtp(input: Input, account: SmtpAccount) {
  try {
    const dns = await import("node:dns");
    dns.setDefaultResultOrder("ipv4first");
  } catch {
    // The process already has a result order. Sending still continues.
  }
  const nodemailer = mailerFromModule(await import("nodemailer"));
  const transport = nodemailer.createTransport({
    host: account.host,
    port: account.port,
    secure: account.secure,
    requireTLS: account.requireTLS,
    auth: { user: account.user, pass: account.pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
    tls: { minVersion: "TLSv1.2", servername: account.host },
  });
  try {
    await transport.sendMail({
      from: account.from,
      to: input.to,
      subject: "Your cidb LMS code",
      text: `Your cidb LMS code is ${input.code}. It expires in 10 minutes.`,
    });
  } catch (err) {
    throw deliveryError(err);
  } finally {
    transport.close();
  }
}

async function sendSendGrid(input: Input) {
  const from = clean(process.env.EMAIL_FROM) || clean(process.env.EMAIL_USER) || clean(process.env.SMTP_USER);
  let res: Response;
  try {
    res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: input.to }] }],
        from: { email: addressOf(from), name: "cidb LMS" },
        subject: "Your cidb LMS code",
        content: [{ type: "text/plain", value: `Your cidb LMS code is ${input.code}. It expires in 10 minutes.` }],
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new OtpDeliveryError(503, "timeout");
  }
  if (!res.ok) throw new OtpDeliveryError(503, res.status === 401 || res.status === 403 ? "auth" : "refused");
}

async function sendWebhook(input: Input) {
  const webhook = process.env.OTP_WEBHOOK_URL;
  if (!webhook) throw new OtpDeliveryError(503, "unconfigured");
  let res: Response;
  try {
    res = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OTP_WEBHOOK_SECRET ?? ""}` },
      body: JSON.stringify({ to: input.to, kind: input.kind, code: input.code }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new OtpDeliveryError(503, "timeout");
  }
  if (!res.ok) throw new OtpDeliveryError(res.status >= 500 ? 503 : res.status, "refused");
}

/** Send a one-time code. Throws OtpDeliveryError with an HTTP status and no contact or code in the message. */
export async function sendOtp(input: Input): Promise<{ channel: "SMS" | "email"; reference: string | null }> {
  if (input.kind === "phone" && twilioReady()) {
    return { channel: "SMS", reference: await sendTwilio(input) };
  }
  if (input.kind === "email") {
    const account = resolveSmtpAccount();
    if (account) {
      if (account.gmail && account.pass.length !== 16) throw new OtpDeliveryError(503, "auth");
      await sendSmtp(input, account);
      return { channel: "email", reference: null };
    }
    if (sendGridReady()) {
      await sendSendGrid(input);
      return { channel: "email", reference: null };
    }
  }
  if (process.env.OTP_WEBHOOK_URL) {
    await sendWebhook(input);
    return { channel: input.kind === "phone" ? "SMS" : "email", reference: null };
  }
  throw new OtpDeliveryError(503, "unconfigured");
}

export function otpProviderConfigured(kind: "phone" | "email"): boolean {
  if (kind === "phone" && twilioReady()) return true;
  if (kind === "email" && emailDeliveryReady()) return true;
  return Boolean(process.env.OTP_WEBHOOK_URL);
}
