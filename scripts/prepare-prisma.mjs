// Sets the Prisma generator and datasource from DATABASE_URL.
// file:... stays SQLite (laptop). postgres... uses PostgreSQL and the Vercel engine.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { assertNoDuplicateEnvKeys } from "../src/lib/env-file.mjs";

function loadEnvFile() {
  assertNoDuplicateEnvKeys();
  if (!existsSync(".env")) return;
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

export function databaseUrl() {
  loadEnvFile();
  return process.env.DATABASE_URL ?? "file:./dev.db";
}

export function usePostgres(url = databaseUrl()) {
  return url.startsWith("postgres");
}

export function preparePrismaSchema() {
  const postgres = usePostgres();
  const path = "prisma/schema.prisma";
  const schema = readFileSync(path, "utf8");
  const eol = schema.includes("\r\n") ? "\r\n" : "\n";
  const generator = postgres
    ? `generator client {${eol}  provider      = "prisma-client-js"${eol}  binaryTargets = ["native", "rhel-openssl-3.0.x"]${eol}}${eol}`
    : `generator client {${eol}  provider = "prisma-client-js"${eol}}${eol}`;
  const datasource = postgres
    ? `datasource db {${eol}  provider  = "postgresql"${eol}  url       = env("DATABASE_URL")${eol}  directUrl = env("DIRECT_URL")${eol}}${eol}`
    : `datasource db {${eol}  provider = "sqlite"${eol}  url      = env("DATABASE_URL")${eol}}${eol}`;
  const next = schema
    .replace(/generator client \{[\s\S]*?\r?\n\}\r?\n/, generator)
    .replace(/datasource db \{[\s\S]*?\r?\n\}\r?\n/, datasource);
  if (next === schema) return postgres;
  writeFileSync(path, next);
  console.log(`[prisma] datasource set to ${postgres ? "postgresql" : "sqlite"}`);
  return postgres;
}

if (process.argv[1] && process.argv[1].endsWith("prepare-prisma.mjs")) {
  preparePrismaSchema();
}
