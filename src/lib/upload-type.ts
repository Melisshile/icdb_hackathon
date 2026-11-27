/** Decide the type from the file bytes. The browser's MIME type is not trusted. */
export function sniffMime(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  if (buf.length === 0 || buf.length > 200_000 || buf.includes(0)) return null;
  const head = buf.subarray(0, Math.min(buf.length, 300)).toString("utf8");
  if (/^\s*</.test(head) || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(head)) return null;
  return "text/plain";
}
