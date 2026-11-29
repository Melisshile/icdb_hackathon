import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { objectStorageConfigured, putObject } from "./object-storage";
import { sniffMime } from "./upload-type";

/**
 * When STORAGE_BUCKET and its key are set, the file goes to that private bucket
 * and the database keeps only the hash and the object key. Otherwise the bytes
 * stay on the evidence row so a laptop or an unconfigured host can still open them.
 * The route checks the bytes, not the browser's MIME type, and does not accept SVG.
 */
export const UPLOAD_DIR = join(process.cwd(), "storage", "uploads");

export const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function saveUpload(file: File) {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is larger than 5 MB. Please use a smaller photo or document.");
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(buf);
  const ext = mime ? ALLOWED_TYPES[mime] : "";
  if (!mime || !ext) throw new Error("Only photos (JPG, PNG, WEBP), PDF or plain text can be uploaded.");
  const sha256 = createHash("sha256").update(buf).digest("hex");
  const storedName = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
  const fileName = file.name.slice(0, 120);
  if (objectStorageConfigured()) {
    try {
      await putObject(`object/${storedName}`, buf, mime);
    } catch {
      throw new Error("The file could not be stored. Try again shortly.");
    }
    return { storedName: `object/${storedName}`, sha256, size: buf.length, mimeType: mime, fileName, bytes: null };
  }
  // Vercel functions have no durable disk. The bytes column is what an unconfigured host reads.
  if (process.env.VERCEL !== "1") {
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(join(UPLOAD_DIR, storedName), buf);
  }
  return { storedName, sha256, size: buf.length, mimeType: mime, fileName, bytes: buf };
}

export async function readUpload(storedName: string) {
  if (!/^[\w.-]+$/.test(storedName)) throw new Error("Invalid file name");
  return readFile(join(UPLOAD_DIR, storedName));
}
