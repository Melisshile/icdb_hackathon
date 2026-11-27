export type Outcome = { code: string; title: string; targetHours: number };

export function parseOutcomes(json: string): Outcome[] {
  try {
    const v = JSON.parse(json) as Outcome[];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
