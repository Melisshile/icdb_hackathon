import type { LogbookActivity } from "./official-logbooks";

/**
 * One outcome / competency area of a logbook template (stored as JSON on LogbookTemplate.outcomes).
 * activities: official activity codes for that outcome (e.g. N Diploma WA001-WA0143, SACQSP 1.1-7.7).
 * minActivities: the number of distinct activity codes that must be verified (official rule, e.g. N Diploma "at least 10").
 */
export type Outcome = { code: string; title: string; targetHours: number; activities?: LogbookActivity[]; minActivities?: number };

export function parseOutcomes(json: string): Outcome[] {
  try {
    const v = JSON.parse(json) as Outcome[];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
