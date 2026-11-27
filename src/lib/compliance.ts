import { prisma } from "./db";
import { computeCsdg } from "./csdg";
import { PG1A_RULES } from "./cidb-official";
import { EMPLOYED_CAP } from "./constants";
import { fmtDate } from "./format";

const DAY = 86400000;

export type CheckStatus = "ok" | "warn" | "fail" | "na";
export type Check = { key: string; label: string; status: CheckStatus; detail: string; ref: string };

function addMonths(d: Date, m: number) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + m);
  return x;
}

export async function loadProjectForCompliance(projectId: string) {
  return prisma.project.findUnique({
    where: { id: projectId },
    include: {
      contractor: true,
      reports: { orderBy: { createdAt: "desc" } },
      placements: {
        include: {
          supervisor: true,
          learner: { include: { entries: { select: { status: true, date: true, hours: true, signOffs: { select: { createdAt: true } } } } } },
        },
      },
    },
  });
}

export type ProjectForCompliance = NonNullable<Awaited<ReturnType<typeof loadProjectForCompliance>>>;

export function evaluateProject(project: ProjectForCompliance, now = new Date()) {
  const csdg = computeCsdg(project, project.placements, now);
  const checks: Check[] = [];
  const active = project.placements.filter((p) => p.status === "ACTIVE");

  // Form A2 - within 30 days of award
  const a2 = project.reports.find((r) => r.form === "A2");
  const a2Due = new Date(project.awardDate.getTime() + PG1A_RULES.a2DueDaysAfterAward * DAY);
  checks.push({
    key: "A2",
    label: "Form A2 Baseline Training Plan submitted",
    ref: "PG 1a: within 30 days of award",
    status: a2 ? (a2.createdAt <= a2Due ? "ok" : "warn") : now > a2Due ? "fail" : "warn",
    detail: a2 ? `Submitted ${fmtDate(a2.createdAt)}${a2.createdAt > a2Due ? " (late)" : ""}` : `Due ${fmtDate(a2Due)}`,
  });

  // Form A3 - interval not exceeding 3 months
  const lastA3 = project.reports.find((r) => r.form === "A3");
  const a3Due = addMonths(lastA3?.createdAt ?? project.startDate, PG1A_RULES.a3MaxIntervalMonths);
  const daysToA3 = Math.ceil((a3Due.getTime() - now.getTime()) / DAY);
  checks.push({
    key: "A3",
    label: "Form A3 Interim Compliance Training Report",
    ref: "PG 1a: intervals not exceeding 3 months",
    status: project.status === "COMPLETED" ? "na" : daysToA3 < 0 ? "fail" : daysToA3 <= 14 ? "warn" : "ok",
    detail: project.status === "COMPLETED" ? "Contract complete" : daysToA3 < 0 ? `Overdue by ${-daysToA3} days` : `Next due ${fmtDate(a3Due)} (in ${daysToA3} days)`,
  });

  // Form A5 - within 30 days of completion
  const a5 = project.reports.find((r) => r.form === "A5");
  const completion = addMonths(project.startDate, project.durationMonths);
  checks.push({
    key: "A5",
    label: "Form A5 Final Training Report",
    ref: "PG 1a: within 30 days of completion",
    status: a5 ? "ok" : project.status === "COMPLETED" ? (now.getTime() > completion.getTime() + 30 * DAY ? "fail" : "warn") : "na",
    detail: a5 ? `Submitted ${fmtDate(a5.createdAt)}` : `Practical completion ${fmtDate(completion)}`,
  });

  // Employed learners <= 33% of CSDG
  checks.push({
    key: "EMP",
    label: "Employed learners within 33% of CSDG",
    ref: "Standard 3.2.2",
    status: csdg.achievedEmployed <= csdg.target * EMPLOYED_CAP ? "ok" : "warn",
    detail: `Employed share ${(csdg.employedShare * 100).toFixed(0)}% of value delivered (cap applied: R ${Math.round(csdg.employedCounted).toLocaleString("en-ZA")})`,
  });

  // Method 2: >= 60% public TVET
  const m2 = project.placements.filter((p) => p.method === 2);
  const tvet = m2.filter((p) => p.learner.publicTvet).length;
  checks.push({
    key: "TVET",
    label: "Method 2: at least 60% from public TVET colleges",
    ref: "Standard 3.2.1 / PG 1a",
    status: m2.length === 0 ? "na" : tvet / m2.length >= PG1A_RULES.minTvetShareMethod2 ? "ok" : "fail",
    detail: m2.length === 0 ? "No Method 2 learners" : `${tvet} of ${m2.length} artisan learners from public TVET (${Math.round((tvet / m2.length) * 100)}%)`,
  });

  // Supervisor ratio (artisan learners) <= 4
  const perSup = new Map<string, number>();
  for (const p of active.filter((x) => x.method <= 2)) if (p.supervisorId) perSup.set(p.supervisorId, (perSup.get(p.supervisorId) ?? 0) + 1);
  const maxRatio = Math.max(0, ...perSup.values());
  checks.push({
    key: "RATIO",
    label: "Max 4 artisan learners per supervisor",
    ref: "PG 1a: unless permitted by NAMB",
    status: perSup.size === 0 ? "na" : maxRatio <= PG1A_RULES.maxArtisanLearnersPerSupervisor ? "ok" : "fail",
    detail: perSup.size === 0 ? "No Method 1/2 learners" : `Highest load: ${maxRatio} learner(s) per supervisor`,
  });

  // Supervisor experience >= 3 years
  const sups = [...new Map(project.placements.filter((p) => p.supervisor).map((p) => [p.supervisorId, p.supervisor!])).values()];
  const junior = sups.filter((s) => (s.yearsExperience ?? 0) < PG1A_RULES.minSupervisorYears);
  checks.push({
    key: "SUPXP",
    label: "Supervisors have 3+ years post-qualification / trade experience",
    ref: "PG 1a Key Personnel",
    status: sups.length === 0 ? "fail" : junior.length === 0 ? "ok" : "warn",
    detail: sups.length === 0 ? "No supervisor appointed" : junior.length === 0 ? `${sups.length} supervisor(s) verified` : `${junior.length} supervisor(s) below 3 years`,
  });

  // Form A4 agreements
  const signedA4 = project.placements.filter((p) => p.a4LearnerSignedAt && p.a4SupervisorSignedAt).length;
  checks.push({
    key: "A4",
    label: "Form A4 Supervisor / Learner agreements signed",
    ref: "Form A4",
    status: project.placements.length === 0 ? "na" : signedA4 === project.placements.length ? "ok" : "warn",
    detail: `${signedA4} of ${project.placements.length} signed`,
  });

  // All beneficiaries registered with cidb
  const unregistered = project.placements.filter((p) => p.learner.eligibilityStatus !== "VERIFIED").length;
  checks.push({
    key: "REG",
    label: "All beneficiaries registered with cidb",
    ref: "Standard 3.3.2(c)",
    status: unregistered === 0 ? "ok" : "fail",
    detail: unregistered === 0 ? `${project.placements.length} of ${project.placements.length} registered` : `${unregistered} not yet verified`,
  });

  // Logbooks signed in the last 30 days
  const signedRecently = active.filter((p) => p.learner.entries.some((e) => e.signOffs.some((s) => now.getTime() - s.createdAt.getTime() < 30 * DAY))).length;
  checks.push({
    key: "LOG",
    label: "Logbooks signed off in the last 30 days",
    ref: "Form A3: signed logbooks / PoE",
    status: active.length === 0 ? "na" : signedRecently === active.length ? "ok" : signedRecently >= active.length / 2 ? "warn" : "fail",
    detail: `${signedRecently} of ${active.length} active learners`,
  });

  const scored = checks.filter((c) => c.status !== "na");
  const score = scored.length ? scored.reduce((a, c) => a + (c.status === "ok" ? 1 : c.status === "warn" ? 0.5 : 0), 0) / scored.length : 1;

  return { csdg, checks, score, completion, a3Due };
}

export async function allProjectsCompliance(where: { contractorId?: string } = {}) {
  const ids = await prisma.project.findMany({ where, select: { id: true }, orderBy: { name: "asc" } });
  const out = [];
  for (const { id } of ids) {
    const p = await loadProjectForCompliance(id);
    if (p) out.push({ project: p, ...evaluateProject(p) });
  }
  return out;
}
