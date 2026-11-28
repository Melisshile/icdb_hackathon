/** True when this contact may see the one-time code on screen, including on Vercel. */
export function isOtpAllowlisted(contact: string): boolean {
  const value = contact.trim().toLowerCase();
  const entries = (process.env.OTP_DEMO_ALLOWLIST ?? "")
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  return entries.some((pattern) => {
    if (pattern.startsWith("*.")) return value.endsWith(pattern.slice(1));
    if (pattern.startsWith("*")) return value.endsWith(pattern.slice(1));
    return value === pattern;
  });
}
