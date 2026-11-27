import { randomInt } from "node:crypto";
import { prisma } from "./db";
import { ApiError } from "./auth";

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

export async function issueOtp(contact: string) {
  const code = String(randomInt(100000, 999999));
  await prisma.otpChallenge.create({ data: { contact, code, expiresAt: new Date(Date.now() + 10 * 60000) } });
  return code;
}

export async function consumeOtp(contact: string, code: string) {
  const ch = await prisma.otpChallenge.findFirst({ where: { contact, used: false, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!ch || ch.code !== code.trim()) throw new ApiError(422, "The code is wrong or has expired. Ask for a new code.");
  await prisma.otpChallenge.update({ where: { id: ch.id }, data: { used: true } });
}
