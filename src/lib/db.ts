import { PrismaClient } from "@prisma/client";
import { assertNoDuplicateEnvKeys } from "./env-file.mjs";
import { assertProductionEnv } from "./env";

assertNoDuplicateEnvKeys();
assertProductionEnv();

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** The URL Prisma's schema reads. Dialect checks must use this, not DATABASE_URL_POOLED. */
export function activeDatabaseUrl(): string {
  return process.env.DATABASE_URL || "file:./dev.db";
}

export function dbProvider(): "postgresql" | "sqlite" {
  return activeDatabaseUrl().startsWith("postgres") ? "postgresql" : "sqlite";
}

function postgresUrl(url: string): boolean {
  return url.startsWith("postgres");
}

/**
 * Vercel Prisma Postgres sets DATABASE_URL to the direct host and DATABASE_URL_POOLED
 * for app traffic. Use the pool only when it is the same engine as DATABASE_URL.
 * A pooled Postgres URL must not override a local SQLite file.
 */
function runtimeDatabaseUrl(): string | undefined {
  const direct = process.env.DATABASE_URL;
  const pooled = process.env.DATABASE_URL_POOLED;
  if (pooled && direct && postgresUrl(pooled) === postgresUrl(direct)) return pooled;
  if (pooled && !direct) return pooled;
  return direct;
}

const url = runtimeDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient(url ? { datasources: { db: { url } } } : undefined);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
