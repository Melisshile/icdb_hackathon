/**
 * Helper for scripts/reseed-live-demo.mjs. Never wipes anything itself.
 *   --check   classify every user as sample / erased / real and print counts (read-only)
 *   --mark    mark sample (and, with --allow-erased, erased) users as demoPersona so the guarded demo seed may replace them
 *   --verify  check the demo data a judge needs is present after the seed
 * Exit codes: 0 ok, 2 refused (real registrations found or verification failed).
 */
import "./load-env";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const args = new Set(process.argv.slice(2));

import { classify, type U } from "./classify";

async function census() {
  const users = await prisma.user.findMany({ select: { id: true, email: true, phone: true, name: true, demoPersona: true, learnerNumber: true, role: true } });
  const groups = { sample: [] as U[], erased: [] as U[], real: [] as U[] };
  for (const u of users) groups[classify(u)].push(u);
  return groups;
}

async function main() {
  const tables = await prisma.$queryRawUnsafe<{ n: bigint | number }[]>(`SELECT count(*) AS n FROM information_schema.tables WHERE table_name = 'User'`).catch(() => [{ n: 1 }]);
  if (Number(tables[0]?.n ?? 1) === 0) {
    console.log("[reseed] the database has no tables yet (fresh database). The --yes run applies migrations first, then loads the demo data.");
    return;
  }
  const g = await census();
  const ref = (u: U) => u.learnerNumber ?? `${u.role.toLowerCase()} ${u.id.slice(0, 6)}`;
  console.log(`[reseed] users: ${g.sample.length} sample, ${g.erased.length} erased, ${g.real.length} real`);
  if (g.erased.length) {
    console.log(`[reseed] erased records (identity already removed): ${g.erased.map(ref).join(", ")}`);
    if (!args.has("--mark")) console.log("[reseed] add --allow-erased to the --yes command to replace them too.");
  }
  if (g.real.length) {
    // Learner numbers only. Never print names, phones or emails.
    console.log(`[reseed] REAL registrations found: ${g.real.map(ref).join(", ")}`);
    console.log("[reseed] Refusing. A reseed deletes every row. Export or move these people first, or keep this database and skip the reseed.");
    process.exitCode = 2;
    return;
  }
  if (args.has("--mark")) {
    if (g.erased.length && !args.has("--allow-erased")) {
      console.log("[reseed] Erased records exist. Re-run with --allow-erased to replace them too (their verified hours are deleted).");
      process.exitCode = 2;
      return;
    }
    const ids = [...g.sample, ...(args.has("--allow-erased") ? g.erased : [])].filter((u) => !u.demoPersona).map((u) => u.id);
    const r = ids.length ? await prisma.user.updateMany({ where: { id: { in: ids } }, data: { demoPersona: true } }) : { count: 0 };
    console.log(`[reseed] marked ${r.count} user(s) as sample personas`);
  }
  if (args.has("--verify")) {
    const [byRole, consents, contractorConsents, vacancies, ndip, demoUsers, bnl] = await Promise.all([
      prisma.user.groupBy({ by: ["role"], where: { demoPersona: true }, _count: true }),
      prisma.consent.count({ where: { status: "GIVEN" } }),
      prisma.consent.count({ where: { status: "GIVEN", partnerId: "p-contractors" } }),
      prisma.vacancy.count({ where: { status: "OPEN" } }),
      prisma.user.count({ where: { templateId: "t-ndip-civ" } }),
      prisma.user.count({ where: { demoPersona: false } }),
      prisma.bnlMockRecord.count(),
    ]);
    const roles = Object.fromEntries(byRole.map((r) => [r.role, r._count]));
    const checks: [string, boolean, string | number][] = [
      ["every user is a sample persona", demoUsers === 0, `${demoUsers} not marked`],
      ["admin persona", (roles.ADMIN ?? 0) >= 1, roles.ADMIN ?? 0],
      ["mentor personas", (roles.MENTOR ?? 0) >= 3, roles.MENTOR ?? 0],
      ["contractor personas", (roles.CONTRACTOR ?? 0) >= 2, roles.CONTRACTOR ?? 0],
      ["partner personas", (roles.PARTNER ?? 0) >= 2, roles.PARTNER ?? 0],
      ["learners", (roles.LEARNER ?? 0) >= 20, roles.LEARNER ?? 0],
      ["consents given", consents >= 20, consents],
      ["contractor job-matching consents", contractorConsents >= 5, contractorConsents],
      ["open vacancies", vacancies >= 3, vacancies],
      ["N Diploma sample learners", ndip >= 2, ndip],
      ["BNL mock records", bnl >= 5, bnl],
    ];
    for (const [name, pass, value] of checks) console.log(`[verify] ${pass ? "PASS" : "FAIL"}  ${name}: ${value}`);
    if (checks.some((c) => !c[1])) process.exitCode = 2;
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : "reseed check failed");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
