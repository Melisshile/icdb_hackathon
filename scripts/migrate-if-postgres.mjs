// Applies committed SQL migrations only when DATABASE_URL is Postgres.
// The laptop SQLite file keeps using `prisma db push`.
import { spawnSync } from "node:child_process";
import { preparePrismaSchema, usePostgres } from "./prepare-prisma.mjs";

if (!usePostgres()) {
  console.log("[prisma] SQLite URL, skipping migrate deploy");
  process.exit(0);
}

preparePrismaSchema();

if (!process.env.DIRECT_URL || !process.env.DIRECT_URL.startsWith("postgres")) {
  // Vercel Prisma Postgres sets DATABASE_URL to the direct host.
  // A website URL in DIRECT_URL must not be used as a database connection.
  process.env.DIRECT_URL = process.env.DATABASE_URL;
  console.log("[prisma] DIRECT_URL was empty or not postgres, using DATABASE_URL for migrations");
}

const result = spawnSync("npx prisma migrate deploy", { stdio: "inherit", shell: true, env: process.env });
if ((result.status ?? 1) !== 0) process.exit(result.status ?? 1);

const seed = spawnSync("npx tsx prisma/seed/index.ts --reference", { stdio: "inherit", shell: true, env: process.env });
process.exit(seed.status ?? 1);
