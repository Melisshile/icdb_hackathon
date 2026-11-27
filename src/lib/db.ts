import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Vercel Prisma Postgres sets DATABASE_URL to the direct host and DATABASE_URL_POOLED for app traffic. */
function runtimeDatabaseUrl(): string | undefined {
  const pooled = process.env.DATABASE_URL_POOLED;
  if (pooled) return pooled;
  return process.env.DATABASE_URL;
}

const url = runtimeDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient(url ? { datasources: { db: { url } } } : undefined);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
