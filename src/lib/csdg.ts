import { CLASS_OF_WORKS, EMPLOYED_CAP, NOTIONAL_COST } from "./constants";

/**
 * BUILD Standard for Developing Skills through Infrastructure Contracts
 * (re-gazetted 31 March 2026, GG No. 54575, 24 April 2026).
 *  - CSDG = St x Pf (works) or PSF x Pf (professional services), Pf from Table 2
 *  - Achievement = people placed x months x notional monthly cost (Table 3)
 *  - Employed learners may not account for more than 33% of the CSDG (3.2.2)
 *  - Only one method per individual at a time (3.2.3)
 */

export type PlacementLike = {
  id: string;
  learnerId: string;
  method: number;
  category: string;
  employed: boolean;
  months: number;
  startDate: Date;
  endDate: Date | null;
  status: string;
};

export type ProjectLike = {
  contractValue: number;
  classOfWorks: string;
  durationMonths: number;
  startDate: Date;
};

export function monthlyCost(p: Pick<PlacementLike, "category" | "employed">): number {
  const c = NOTIONAL_COST[p.category];
  if (!c) return 0;
  return p.employed ? (c.employed ?? 0) : c.unemployed;
}

export function monthsBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.max(0, ms / (1000 * 60 * 60 * 24 * 30.4375));
}

export function placementMonthsToDate(p: PlacementLike, now = new Date()): number {
  const end = p.endDate && p.endDate < now ? p.endDate : now;
  return Math.min(p.months, monthsBetween(p.startDate, end));
}

export function computeCsdg(project: ProjectLike, placements: PlacementLike[], now = new Date()) {
  const cls = CLASS_OF_WORKS[project.classOfWorks] ?? { label: project.classOfWorks, pf: 0.0025 };
  const target = project.contractValue * cls.pf;

  let achievedEmployed = 0;
  let achievedUnemployed = 0;
  let plannedTotal = 0;
  const byMethod: Record<number, { people: number; achieved: number; planned: number }> = { 1: z(), 2: z(), 3: z(), 4: z() };
  const people = new Map<number, Set<string>>();

  for (const p of placements) {
    const cost = monthlyCost(p);
    const toDate = cost * placementMonthsToDate(p, now);
    const planned = cost * p.months;
    if (p.employed) achievedEmployed += toDate;
    else achievedUnemployed += toDate;
    plannedTotal += planned;
    const m = byMethod[p.method] ?? (byMethod[p.method] = z());
    const seen = people.get(p.method) ?? new Set<string>();
    seen.add(p.learnerId);
    people.set(p.method, seen);
    m.achieved += toDate;
    m.planned += planned;
  }
  for (const [method, seen] of people) {
    const m = byMethod[method];
    if (m) m.people = seen.size;
  }

  const employedCap = target * EMPLOYED_CAP;
  const employedCounted = Math.min(achievedEmployed, employedCap);
  const achieved = achievedUnemployed + employedCounted;
  const rawAchieved = achievedUnemployed + achievedEmployed;
  const employedShare = rawAchieved > 0 ? achievedEmployed / rawAchieved : 0;

  const elapsed = Math.min(1, monthsBetween(project.startDate, now) / Math.max(1, project.durationMonths));
  const progress = target > 0 ? achieved / target : 0;
  const expected = elapsed; // straight-line expectation over the contract duration
  const plannedCoverage = target > 0 ? plannedTotal / target : 0;

  let status: "ON_TRACK" | "AT_RISK" | "BEHIND" | "ACHIEVED";
  if (progress >= 1) status = "ACHIEVED";
  else if (progress >= expected * 0.9) status = "ON_TRACK";
  else if (progress >= expected * 0.6) status = "AT_RISK";
  else status = "BEHIND";

  return {
    pf: cls.pf,
    classLabel: cls.label,
    target,
    achieved,
    achievedEmployed,
    employedCounted,
    employedShare,
    employedCapOk: achievedEmployed <= employedCap,
    plannedTotal,
    plannedCoverage,
    progress,
    elapsed,
    status,
    beneficiaries: new Set(placements.map((p) => p.learnerId)).size,
    byMethod,
  };
}

function z() {
  return { people: 0, achieved: 0, planned: 0 };
}

export const CSDG_STATUS_LABEL = {
  ACHIEVED: "CSDG achieved",
  ON_TRACK: "On track",
  AT_RISK: "At risk",
  BEHIND: "Behind target",
} as const;
