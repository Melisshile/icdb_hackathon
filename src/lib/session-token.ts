import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "cidb_lms_session";
const MAX_AGE = 60 * 60 * 12; // 12 hours

/** Well-known demo value. Refused when DEMO_MODE is false. */
export const DEMO_SESSION_SECRET = "team-mhile-cidb-lms-demo-secret-change-me";

export function isDemoMode(): boolean {
  return (process.env.DEMO_MODE ?? "true").toLowerCase() !== "false";
}

/** /demo and one-click sample sign-in. Independent of DEMO_MODE so a hosted site can do both. */
export function isDemoEnabled(): boolean {
  return (process.env.DEMO_ENABLED ?? "true").toLowerCase() !== "false";
}

/**
 * Return the OTP on screen until a real sender is configured.
 * Set OTP_SHOW_CODE=false to force codes off the response.
 * Set SMS_PROVIDER or EMAIL_PROVIDER once a sender is installed.
 */
export function revealOtpCode(): boolean {
  if ((process.env.OTP_SHOW_CODE ?? "").toLowerCase() === "false") return false;
  if (process.env.SMS_PROVIDER || process.env.EMAIL_PROVIDER) return false;
  return true;
}

/** HMAC key for the session cookie and for hashed OTP codes. */
export function sessionSecret(): string {
  const value = process.env.SESSION_SECRET ?? "";
  if (!isDemoMode()) {
    if (!value || value === DEMO_SESSION_SECRET) {
      throw new Error("SESSION_SECRET must be a unique value when DEMO_MODE is false.");
    }
    return value;
  }
  return value || DEMO_SESSION_SECRET;
}

/** Secure cookies on Vercel and whenever this is not the local demo. COOKIE_SECURE overrides this. */
export function sessionCookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.VERCEL === "1") return true;
  return !isDemoMode();
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

export function createSessionToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, sig] = parts as [string, string, string];
  const expected = sign(`${userId}.${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return null;
  return userId;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
  get secure() {
    return sessionCookieSecure();
  },
};
