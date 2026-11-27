import { prisma } from "./db";
import { parseOutcomes } from "./templates";

const DAY = 24 * 60 * 60 * 1000;

export type LearnerProgress = Awaited<ReturnType<typeof learnerProgress>>;

export async function learnerProgress(learnerId: string) {
  const learner = await prisma.user.findUnique({
    where: { id: learnerId },
    include: { template: true, entries: { include: { evidence: true } }, placements: { include: { project: true } } },
  });
  if (!learner) return null;
  return progressFrom(learner);
}

type LearnerWith = {
  template: { requiredHours: number; outcomes: string } | null;
  entries: { status: string; hours: number; outcomeCode: string; date: Date; submittedAt: Date; evidence: unknown[] }[];
  placements: { status: string }[];
};

export function progressFrom(learner: LearnerWith, now = new Date()) {
  const required = learner.template?.requiredHours ?? 0;
  const outcomes = parseOutcomes(learner.template?.outcomes ?? "[]");
  let verified = 0, pending = 0, revision = 0, rejected = 0, evidence = 0;
  let lastVerified: Date | null = null;
  const byOutcome = new Map<string, number>();
  for (const e of learner.entries) {
    evidence += e.evidence.length;
    if (e.status === "APPROVED") {
      verified += e.hours;
      byOutcome.set(e.outcomeCode, (byOutcome.get(e.outcomeCode) ?? 0) + e.hours);
      if (!lastVerified || e.date > lastVerified) lastVerified = e.date;
    } else if (e.status === "PENDING") pending += e.hours;
    else if (e.status === "REVISION") revision += 1;
    else if (e.status === "REJECTED") rejected += 1;
  }
  const coverage = outcomes.map((o) => ({ ...o, hours: byOutcome.get(o.code) ?? 0, pct: o.targetHours ? Math.min(1, (byOutcome.get(o.code) ?? 0) / o.targetHours) : 0 }));
  const covered = coverage.filter((c) => c.hours > 0).length;
  const hoursPct = required ? Math.min(1, verified / required) : 0;
  const outcomePct = outcomes.length ? covered / outcomes.length : 0;
  const poeReadiness = Math.round((hoursPct * 0.7 + outcomePct * 0.3) * 100) / 100;
  const completed = hoursPct >= 1 || learner.placements.some((p) => p.status === "COMPLETED");
  const gaps = coverage.filter((c) => c.pct < 0.34).map((c) => c.title);

  const flags: string[] = [];
  const pendingEntries = learner.entries.filter((e) => e.status === "PENDING");
  if (!lastVerified || now.getTime() - lastVerified.getTime() > 30 * DAY) flags.push("No verified entry in 30 days");
  if (revision > 0) flags.push(`${revision} entr${revision === 1 ? "y needs" : "ies need"} changes`);
  if (pendingEntries.some((e) => now.getTime() - e.submittedAt.getTime() > 7 * DAY)) flags.push("Sign-off waiting more than 7 days");

  return {
    required,
    verified,
    pending,
    revision,
    rejected,
    evidence,
    entries: learner.entries.length,
    hoursPct,
    outcomePct,
    poeReadiness,
    completed,
    coverage,
    gaps,
    lastVerified,
    flags,
    atRisk: !completed && flags.length > 0,
  };
}
