/**
 * Logbook hours. One dated entry is one day's work, so a day holds at most one long shift.
 * Default 14 h (a 12 h shift plus travel/overtime); set LOGBOOK_MAX_DAILY_HOURS between 8 and 24 to change it.
 * Weekly diaries (SACQSP) are still filled in per day and countersigned weekly.
 */
export const DEFAULT_MAX_DAILY_HOURS = 14;

export function maxDailyHours(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.LOGBOOK_MAX_DAILY_HOURS ?? "");
  return Number.isFinite(n) && n >= 8 && n <= 24 ? n : DEFAULT_MAX_DAILY_HOURS;
}

/** At least half an hour, at most `max` hours, stored to the nearest half hour. */
export function parseHours(value: number, max = maxDailyHours()): number | null {
  if (!(typeof value === "number" && Number.isFinite(value) && value >= 0.5 && value <= max)) return null;
  const rounded = Math.round(value * 2) / 2;
  if (rounded < 0.5 || rounded > max) return null;
  return rounded;
}

/** True when the hours already logged on a day plus this entry still fit in one day. */
export function fitsInDay(alreadyLogged: number, adding: number, max = maxDailyHours()): boolean {
  return alreadyLogged + adding <= max + 1e-9;
}

export function hoursError(max = maxDailyHours()): string {
  return `Hours must be between 0.5 and ${max} for one day.`;
}

/** UTC calendar-day window for a logbook date (dates are stored at midnight UTC or 06:00 SAST seed times). */
export function dayWindow(date: Date): { gte: Date; lt: Date } {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  return { gte: start, lt: new Date(start.getTime() + 86_400_000) };
}
