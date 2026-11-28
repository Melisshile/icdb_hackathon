import { createHmac } from "node:crypto";
import { sessionSecret } from "./session-token";

/** South African ID number check (YYMMDD SSSS C A Z, Luhn checksum) - REG-5 on sample data only. */
export function checkSaId(id: string, now = new Date()) {
  const s = id.replace(/\s/g, "");
  if (!/^\d{13}$/.test(s)) return { valid: false, reason: "ID number must have 13 digits" } as const;
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    let d = Number(s[i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  if (sum % 10 !== 0) return { valid: false, reason: "ID number checksum is not valid" } as const;
  const yy = Number(s.slice(0, 2)), mm = Number(s.slice(2, 4)), dd = Number(s.slice(4, 6));
  const century = yy + 2000 > now.getFullYear() ? 1900 : 2000;
  const dob = new Date(Date.UTC(century + yy, mm - 1, dd));
  if (dob.getUTCMonth() !== mm - 1) return { valid: false, reason: "ID number date of birth is not valid" } as const;
  const age = (now.getTime() - dob.getTime()) / (365.25 * 86400000);
  const gender = Number(s.slice(6, 10)) >= 5000 ? "Male" : "Female";
  const citizen = s[10] === "0" ? "South Africa" : "Permanent Resident";
  return { valid: true, age: Math.floor(age), gender, citizen, youth: age >= 18 && age <= 35 } as const;
}

function idPepper(): string {
  const pepper = process.env.ID_HASH_PEPPER ?? "";
  return pepper || sessionSecret();
}

export function hashId(id: string): string {
  return createHmac("sha256", idPepper() + ":id").update(id.replace(/\s/g, "")).digest("hex");
}

/** BUILD youth is 18 to 35. Under 18 is a minor. No ID means the person declined to say. */
export function ageBandFor(age: number): "MINOR" | "YOUTH" | "ADULT" {
  if (age < 18) return "MINOR";
  if (age <= 35) return "YOUTH";
  return "ADULT";
}

export function maskId(id: string): string {
  const s = id.replace(/\s/g, "");
  return "*".repeat(Math.max(0, s.length - 4)) + s.slice(-4);
}
