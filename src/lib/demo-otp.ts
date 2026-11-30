import { isOtpAllowlisted } from "./messaging/otp-allowlist";

/**
 * Who may see a one-time code on screen (hackathon demo only).
 *
 * A code is shown for an OTP_DEMO_ALLOWLIST contact only when ALL of these hold:
 *  - the request carries a valid /demo gate cookie (the room passphrase was entered), and
 *  - the contact is a new registration, or an existing sample person (demoPersona = true), and
 *  - that sample person is not in a privileged role (ADMIN by default; see OTP_DEMO_DENY_ROLES).
 * Real accounts (demoPersona = false) never see a code on screen, even if their address matches the allowlist.
 * Privileged sample accounts sign in only with the one-click buttons on /demo, which sit behind the same gate.
 */
export type DemoOtpInput = {
  contact: string;
  gateOpen: boolean;
  user: { role: string; demoPersona: boolean } | null;
  env?: NodeJS.ProcessEnv;
};

export type DemoOtpDecision =
  | { show: true; demoContact: true }
  | { show: false; demoContact: boolean; reason: "not-allowlisted" | "gate-closed" | "privileged" | "real-account" };

export function deniedDemoRoles(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const raw = env.OTP_DEMO_DENY_ROLES ?? "ADMIN";
  return new Set(raw.split(",").map((r) => r.trim().toUpperCase()).filter(Boolean));
}

export function demoOtpDecision(input: DemoOtpInput): DemoOtpDecision {
  const env = input.env ?? process.env;
  if (!isOtpAllowlisted(input.contact, env)) return { show: false, demoContact: false, reason: "not-allowlisted" };
  if (input.user && !input.user.demoPersona) return { show: false, demoContact: false, reason: "real-account" };
  if (!input.gateOpen) return { show: false, demoContact: true, reason: "gate-closed" };
  if (input.user && deniedDemoRoles(env).has(input.user.role.toUpperCase())) return { show: false, demoContact: true, reason: "privileged" };
  return { show: true, demoContact: true };
}

/** Codes per contact per 10 minutes. Shared sample logins get a higher cap; real accounts keep the strict one. */
export const OTP_MAX_ISSUES = 5;
export function otpIssueCap(demoContact: boolean, env: NodeJS.ProcessEnv = process.env): number {
  if (!demoContact) return OTP_MAX_ISSUES;
  const n = Number.parseInt(env.OTP_DEMO_MAX_ISSUES ?? "", 10);
  return Number.isFinite(n) && n >= OTP_MAX_ISSUES && n <= 100 ? n : 30;
}

/** Requests per minute per network. The venue Wi-Fi is one IP, so sample contacts behind the gate get more room. */
export function otpIpCap(demoContact: boolean): number {
  return demoContact ? 40 : 5;
}
