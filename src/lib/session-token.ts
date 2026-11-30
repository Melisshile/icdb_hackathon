import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "cidb_lms_session";
const MAX_AGE = 60 * 60 * 12; // 12 hours

/** Well-known demo value. Refused when DEMO_MODE is false. */
export const DEMO_SESSION_SECRET = "team-mhile-cidb-lms-demo-secret-change-me";

export function isDemoMode(): boolean {
  return (process.env.DEMO_MODE ?? "true").toLowerCase() !== "false";
}

/**
 * Sample sign-in. On a laptop it is open unless DEMO_ENABLED=false.
 * On Vercel it stays closed until DEMO_GATE is set to a passphrase of at least DEMO_GATE_MIN_LENGTH (12) characters,
 * so the public URL is not an admin login.
 */
export function isDemoEnabled(): boolean {
  if ((process.env.DEMO_ENABLED ?? "true").toLowerCase() === "false") return false;
  if (process.env.VERCEL === "1" && !demoGateStrong()) return false;
  return true;
}

/** Minimum DEMO_GATE length on a hosted site (default 12, never below 8). A short room passphrase is easy to guess. */
export function demoGateMinLength(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number.parseInt(env.DEMO_GATE_MIN_LENGTH ?? "", 10);
  return Number.isFinite(n) && n >= 8 ? n : 12;
}

export function demoGateStrong(env: NodeJS.ProcessEnv = process.env): boolean {
  const gate = env.DEMO_GATE ?? "";
  return gate.length >= demoGateMinLength(env);
}

/** Why /demo is closed, for a friendly message. Never returns the passphrase itself. */
export function demoState(env: NodeJS.ProcessEnv = process.env): "open" | "off" | "not-ready" {
  if ((env.DEMO_ENABLED ?? "true").toLowerCase() === "false") return "off";
  if (env.VERCEL === "1" && !demoGateStrong(env)) return "not-ready";
  return "open";
}

/** Constant-time passphrase check. Surrounding spaces are ignored, so a pasted passphrase still works. */
export function demoGateMatches(key: string, gate = process.env.DEMO_GATE ?? ""): boolean {
  if (!gate) return false;
  const a = createHmac("sha256", "demo-gate-compare").update(key.trim()).digest();
  const b = createHmac("sha256", "demo-gate-compare").update(gate.trim()).digest();
  return timingSafeEqual(a, b);
}

export const DEMO_GATE_COOKIE = "cidb_lms_demo_gate";

/** True when /demo can list sample accounts for this request. */
export function demoAccessGranted(gateCookie: string | undefined): boolean {
  if (!isDemoEnabled()) return false;
  const gate = process.env.DEMO_GATE;
  if (!gate) return process.env.VERCEL !== "1";
  const expected = demoGateToken(gate);
  if (!gateCookie) return false;
  const a = Buffer.from(gateCookie);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function demoGateToken(gate = process.env.DEMO_GATE ?? ""): string {
  return createHmac("sha256", sessionSecret()).update(`demo-gate.${gate}`).digest("base64url");
}

/**
 * The one-time code is shown only on the local demo.
 * A hosted site never puts it in the response. Set OTP_WEBHOOK_URL to deliver it.
 * Sample (.demo) contacts on a hosted site are handled by lib/demo-otp.ts, behind the /demo gate.
 */
export function revealOtpCode(): boolean {
  if ((process.env.OTP_SHOW_CODE ?? "").toLowerCase() === "false") return false;
  if (process.env.VERCEL === "1") return false;
  if (process.env.SMS_PROVIDER || process.env.EMAIL_PROVIDER || process.env.OTP_WEBHOOK_URL) return false;
  return isDemoMode();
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

export function createSessionToken(userId: string, epoch = 0): string {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `${userId}.${epoch}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): { userId: string; epoch: number } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, epochText, exp, sig] = parts as [string, string, string, string];
  const epoch = Number(epochText);
  if (!Number.isInteger(epoch) || epoch < 0) return null;
  const expected = sign(`${userId}.${epoch}.${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return null;
  return { userId, epoch };
}

export function cookieValue(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    return decodeURIComponent(trimmed.slice(eq + 1));
  }
  return undefined;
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
