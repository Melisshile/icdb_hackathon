import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { ApiError } from "./api-error";
import { sessionSecret } from "./session-token";
import { OTP_MAX_ISSUES } from "./demo-otp";

const OTP_WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function normaliseContact(raw: string): { kind: "email" | "phone"; value: string } {
  const v = raw.trim();
  if (v.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new ApiError(422, "That email address does not look right.");
    return { kind: "email", value: v.toLowerCase() };
  }
  let d = v.replace(/[\s()-]/g, "");
  if (d.startsWith("0")) d = "+27" + d.slice(1);
  if (d.startsWith("27")) d = "+" + d;
  if (!/^\+27[6-8]\d{8}$/.test(d)) throw new ApiError(422, "Enter a South African cellphone number, e.g. 071 234 5678.");
  return { kind: "phone", value: d };
}

function hashOtp(contact: string, code: string): string {
  return createHmac("sha256", sessionSecret()).update(`otp:${contact}:${code.trim()}`).digest("hex");
}

function sameHash(stored: string, computed: string): boolean {
  const a = Buffer.from(stored);
  const b = Buffer.from(computed);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Counts stored codes only. A failed send must not call storeOtp, so it does not use up the quota.
 * maxIssues defaults to 5 per 10 minutes; only shared sample logins behind the /demo gate get more (lib/demo-otp.ts).
 */
export async function assertOtpQuota(contact: string, maxIssues = OTP_MAX_ISSUES) {
  const since = new Date(Date.now() - OTP_WINDOW_MS);
  const recent = await prisma.otpChallenge.count({ where: { contact, createdAt: { gt: since } } });
  if (recent >= maxIssues) throw new ApiError(429, "Too many codes. Wait a few minutes and try again.");
}

export function createOtpCode(): string {
  return String(randomInt(100000, 999999));
}

export async function storeOtp(contact: string, code: string) {
  await prisma.otpChallenge.create({
    data: { contact, code: hashOtp(contact, code), attempts: 0, expiresAt: new Date(Date.now() + OTP_WINDOW_MS) },
  });
}

/** Checks a code without using it up, so registration can confirm it and still submit later. A wrong guess counts as an attempt. */
export async function confirmOtp(contact: string, code: string) {
  const ch = await openChallenge(contact);
  if (!sameHash(ch.code, hashOtp(contact, code))) await noteWrongAttempt(ch);
}

async function openChallenge(contact: string) {
  const ch = await prisma.otpChallenge.findFirst({ where: { contact, used: false, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!ch) throw new ApiError(422, "The code is wrong or has expired. Ask for a new code.");
  if (ch.attempts >= MAX_ATTEMPTS) {
    await prisma.otpChallenge.update({ where: { id: ch.id }, data: { used: true } });
    throw new ApiError(422, "Too many attempts. Ask for a new code.");
  }
  return ch;
}

async function noteWrongAttempt(ch: { id: string; attempts: number }) {
  const attempts = ch.attempts + 1;
  await prisma.otpChallenge.update({ where: { id: ch.id }, data: { attempts, used: attempts >= MAX_ATTEMPTS } });
  throw new ApiError(422, attempts >= MAX_ATTEMPTS ? "Too many attempts. Ask for a new code." : "The code is wrong or has expired. Ask for a new code.");
}

export async function consumeOtp(contact: string, code: string) {
  const ch = await openChallenge(contact);
  if (!sameHash(ch.code, hashOtp(contact, code))) await noteWrongAttempt(ch);
  await prisma.otpChallenge.update({ where: { id: ch.id }, data: { used: true } });
}
