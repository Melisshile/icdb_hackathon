import { NextResponse } from "next/server";
import { ApiError } from "./auth";

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "Request body must be JSON.");
  }
}

export function str(v: unknown, field: string, { required = true, max = 500 } = {}): string {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
  if (required && !s) throw new ApiError(422, `${field} is required.`);
  if (s.length > max) throw new ApiError(422, `${field} is too long (max ${max} characters).`);
  return s;
}

export function baseUrl(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });
