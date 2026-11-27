import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";

/**
 * Evidence is stored on local disk (storage/uploads) and streamed through an
 * access-checked API route, never from /public, so only the learner, their mentor,
 * cidb admins and consented partners can open it (POPIA, SEC-1).
 * Swap this module for Azure Blob / S3 in production.
 */
export const UPLOAD_DIR = join(process.cwd(), "storage", "uploads");

export const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function saveUpload(file: File) {
  const mime = file.type || "application/octet-stream";
  const ext = ALLOWED_TYPES[mime] ?? extname(file.name).toLowerCase();
  if (!ALLOWED_TYPES[mime]) throw new Error("Only photos (JPG, PNG, WEBP), PDF or text files can be uploaded.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is larger than 5 MB. Please use a smaller photo or document.");
  const buf = Buffer.from(await file.arrayBuffer());
  const sha256 = createHash("sha256").update(buf).digest("hex");
  const storedName = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
  // Vercel functions have no durable disk. The bytes column is what production reads.
  if (process.env.VERCEL !== "1") {
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(join(UPLOAD_DIR, storedName), buf);
  }
  return { storedName, sha256, size: buf.length, mimeType: mime, fileName: file.name.slice(0, 120), bytes: buf };
}

export async function readUpload(storedName: string) {
  if (!/^[\w.-]+$/.test(storedName)) throw new Error("Invalid file name");
  return readFile(join(UPLOAD_DIR, storedName));
}
