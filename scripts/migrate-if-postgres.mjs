// Applies committed SQL migrations only when DATABASE_URL is Postgres.
// The laptop SQLite file keeps using `prisma db push`.
import { spawnSync } from "node:child_process";
import { preparePrismaSchema, usePostgres } from "./prepare-prisma.mjs";

if (!usePostgres()) {
  console.log("[prisma] SQLite URL, skipping migrate deploy");
  process.exit(0);
}

preparePrismaSchema();

if (!process.env.DIRECT_URL) {
  // Vercel Prisma Postgres sets DATABASE_URL to the direct host.
  // A classic setup that already uses DATABASE_URL as the direct string is the same fallback.
  process.env.DIRECT_URL = process.env.DATABASE_URL;
  console.log("[prisma] DIRECT_URL was empty, using DATABASE_URL for migrations");
}

const result = spawnSync("npx prisma migrate deploy", { stdio: "inherit", shell: true, env: process.env });
process.exit(result.status ?? 1);
