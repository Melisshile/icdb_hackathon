import { createHash, createHmac } from "node:crypto";

/** Private S3-compatible bucket. Empty settings keep evidence bytes in the database. */
export function objectStorageConfigured(): boolean {
  return Boolean(process.env.STORAGE_BUCKET && process.env.STORAGE_ACCESS_KEY_ID && process.env.STORAGE_SECRET_ACCESS_KEY && process.env.STORAGE_ENDPOINT);
}

export function isObjectKey(storedName: string): boolean {
  return storedName.startsWith("object/") && !storedName.includes("..");
}

export function evidenceSource(row: { bytes: Uint8Array | Buffer | null; storedName: string }): "bytes" | "object" | "disk" {
  if (row.bytes && row.bytes.byteLength > 0) return "bytes";
  if (isObjectKey(row.storedName)) return "object";
  return "disk";
}

function sha256Hex(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function signingKey(secret: string, dateStamp: string, region: string): Buffer {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, dateStamp), region), "s3"), "aws4_request");
}

function amzDate(now: Date): { amz: string; stamp: string } {
  const amz = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amz, stamp: amz.slice(0, 8) };
}

function objectUrl(key: string): URL {
  const endpoint = (process.env.STORAGE_ENDPOINT ?? "").replace(/\/$/, "");
  const bucket = process.env.STORAGE_BUCKET ?? "";
  const path = key.split("/").map(encodeURIComponent).join("/");
  return new URL(`${endpoint}/${bucket}/${path}`);
}

function settings() {
  return {
    region: process.env.STORAGE_REGION || "af-south-1",
    accessKey: process.env.STORAGE_ACCESS_KEY_ID ?? "",
    secret: process.env.STORAGE_SECRET_ACCESS_KEY ?? "",
  };
}

/** A private GET that expires in 60 seconds. The caller must already have checked who may see the file. */
export function signedGetUrl(key: string, expiresSeconds = 60, now = new Date()): string {
  if (!isObjectKey(key)) throw new Error("storage_key");
  const { region, accessKey, secret } = settings();
  const url = objectUrl(key);
  const { amz, stamp } = amzDate(now);
  const credential = `${accessKey}/${stamp}/${region}/s3/aws4_request`;
  const pairs: [string, string][] = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", credential],
    ["X-Amz-Date", amz],
    ["X-Amz-Expires", String(expiresSeconds)],
    ["X-Amz-SignedHeaders", "host"],
  ];
  const canonicalQuery = pairs
    .map(([k, v]) => [encodeURIComponent(k), encodeURIComponent(v)] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const canonical = ["GET", url.pathname, canonicalQuery, `host:${url.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const scope = `${stamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amz, scope, sha256Hex(canonical)].join("\n");
  const signature = createHmac("sha256", signingKey(secret, stamp, region)).update(stringToSign).digest("hex");
  return `${url.origin}${url.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/** Upload one object. The error text is a fixed code so a failure cannot leak the bucket address. */
export async function putObject(key: string, body: Buffer, contentType: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  if (!isObjectKey(key)) throw new Error("storage_key");
  const { region, accessKey, secret } = settings();
  const url = objectUrl(key);
  const { amz, stamp } = amzDate(new Date());
  const payloadHash = sha256Hex(body);
  const canonicalHeaders = `content-type:${contentType}\nhost:${url.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amz}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonical = ["PUT", url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${stamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amz, scope, sha256Hex(canonical)].join("\n");
  const signature = createHmac("sha256", signingKey(secret, stamp, region)).update(stringToSign).digest("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "PUT",
      headers: {
        "content-type": contentType,
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amz,
        authorization,
      },
      body: new Blob([Uint8Array.from(body)]),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error("storage_unreachable");
  }
  if (!res.ok) throw new Error("storage_rejected");
}

/** Remove one private object. A missing bucket is not an error. The error text never includes the address. */
export async function deleteObject(key: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  if (!objectStorageConfigured() || !isObjectKey(key)) return;
  const { region, accessKey, secret } = settings();
  const url = objectUrl(key);
  const { amz, stamp } = amzDate(new Date());
  const payloadHash = sha256Hex("");
  const canonicalHeaders = `host:${url.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amz}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = ["DELETE", url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${stamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amz, scope, sha256Hex(canonical)].join("\n");
  const signature = createHmac("sha256", signingKey(secret, stamp, region)).update(stringToSign).digest("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "DELETE",
      headers: { "x-amz-content-sha256": payloadHash, "x-amz-date": amz, authorization },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error("storage_unreachable");
  }
  if (!res.ok && res.status !== 404) throw new Error("storage_rejected");
}
