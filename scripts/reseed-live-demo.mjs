#!/usr/bin/env node
/**
 * One-command, guarded reseed of the HOSTED demo database (Vercel Prisma Postgres).
 *
 *   set RESEED_DATABASE_URL=postgres://...@db.prisma.io:5432/postgres?sslmode=require   (direct URL, not the pooled one)
 *   npm run reseed:live                       -> dry run: classifies users, changes nothing
 *   npm run reseed:live -- --yes --confirm-host=db.prisma.io [--allow-erased]
 *
 * What --yes does, in order:
 *   1. points Prisma at Postgres (prepare-prisma + generate) using RESEED_DATABASE_URL only - never DATABASE_URL from .env
 *   2. prisma migrate deploy
 *   3. refuses if any REAL registration exists (prints learner numbers only)
 *   4. marks seeded/sample users as demoPersona (so the wipe guard allows them to be replaced)
 *   5. runs the demo seed with SEED_RESET=yes (wipes and reloads every table with fictional sample data)
 *   6. verifies personas, consents, vacancies, N Diploma learners and BNL records
 *   7. switches Prisma back to the laptop's SQLite client
 * Nothing in this script prints the database URL or any secret.
 */
import { spawnSync } from "node:child_process";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");

const url = (process.env.RESEED_DATABASE_URL ?? "").trim();
function fail(msg) {
  console.error(`[reseed] ${msg}`);
  process.exit(2);
}
if (!url) fail("Set RESEED_DATABASE_URL to the DIRECT Postgres URL of the hosted database (Vercel > Storage > Prisma Postgres > .env.local, DATABASE_URL). It is read only from the environment, never from .env.");
if (!/^postgres(ql)?:\/\//.test(url)) fail("RESEED_DATABASE_URL must start with postgres:// (use the direct URL, not prisma+postgres:// or a website address).");
let host;
try {
  host = new URL(url).hostname;
} catch {
  fail("RESEED_DATABASE_URL is not a valid URL.");
}
if (/accelerate|pooler|pooled/i.test(host)) fail(`Host ${host} looks like a pooled connection. Use the direct host (db.prisma.io).`);

const run = has("--yes");
if (run && opt("confirm-host") !== host) fail(`To wipe and reload ${host}, add --confirm-host=${host}`);

const remoteEnv = { ...process.env, DATABASE_URL: url, DIRECT_URL: url, DATABASE_URL_POOLED: url };
function step(label, cmd, env = remoteEnv, allowFail = false) {
  console.log(`\n[reseed] ${label}`);
  const r = spawnSync(cmd, { stdio: "inherit", shell: true, env });
  if ((r.status ?? 1) !== 0 && !allowFail) {
    restoreLocal();
    fail(`${label} failed (exit ${r.status}). Nothing after this step ran.`);
  }
  return r.status ?? 1;
}
function restoreLocal() {
  const localEnv = { ...process.env };
  for (const k of ["DATABASE_URL", "DIRECT_URL", "DATABASE_URL_POOLED", "SEED_RESET"]) delete localEnv[k];
  console.log("\n[reseed] switching Prisma back to the laptop database from .env");
  spawnSync("node scripts/prepare-prisma.mjs && npx prisma generate", { stdio: "inherit", shell: true, env: localEnv });
}

console.log(`[reseed] target host: ${host} (${run ? "RESEED" : "dry run - nothing is changed"})`);
step("Prisma client for Postgres", "node scripts/prepare-prisma.mjs && npx prisma generate");
if (!run) {
  const code = step("Classify users (read-only)", "npx tsx prisma/seed/reseed-check.ts --check", remoteEnv, true);
  restoreLocal();
  console.log(code === 0 ? `\n[reseed] Dry run OK. To reseed: npm run reseed:live -- --yes --confirm-host=${host}${has("--allow-erased") ? " --allow-erased" : ""}` : "\n[reseed] Dry run found a blocker (see above).");
  process.exit(code);
}
step("Apply migrations", "npx prisma migrate deploy");
step("Mark sample users", `npx tsx prisma/seed/reseed-check.ts --mark${has("--allow-erased") ? " --allow-erased" : ""}`);
step("Load demo data (wipes and reloads)", "npx tsx prisma/seed/index.ts --demo", { ...remoteEnv, SEED_RESET: "yes" });
const verified = step("Verify demo data", "npx tsx prisma/seed/reseed-check.ts --verify", remoteEnv, true);
restoreLocal();
console.log(verified === 0 ? "\n[reseed] Done. Open /demo on the live site, enter the room passphrase and sign in as a sample person." : "\n[reseed] Seed ran but verification failed (see FAIL lines). Run it again; it is safe to repeat.");
process.exit(verified);
