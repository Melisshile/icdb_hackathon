/** Logbook hours: at least half an hour, at most a week, stored to the nearest half hour. */
export function parseHours(value: number): number | null {
  if (!(typeof value === "number" && Number.isFinite(value) && value >= 0.5 && value <= 168)) return null;
  const rounded = Math.round(value * 2) / 2;
  if (rounded < 0.5 || rounded > 168) return null;
  return rounded;
}
