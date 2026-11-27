import { splitList } from "./format";

export type Targeting = {
  targetDisciplines: string;
  targetLevels: string;
  targetProvinces: string;
  targetLearnerTypes: string;
};

export type LearnerProfile = {
  discipline: string | null;
  level: string | null;
  province: string | null;
  learnerType: string | null;
};

/** JOB-2 / JOB-3: every non-empty rule must include the learner's value. Empty rule = open to all. */
export function matchVacancy(v: Targeting, l: LearnerProfile) {
  const rules = [
    { key: "Discipline", allowed: splitList(v.targetDisciplines), value: l.discipline },
    { key: "Level", allowed: splitList(v.targetLevels), value: l.level },
    { key: "Province", allowed: splitList(v.targetProvinces), value: l.province },
    { key: "Learner type", allowed: splitList(v.targetLearnerTypes), value: l.learnerType },
  ];
  const reasons: string[] = [];
  let ok = true;
  for (const r of rules) {
    if (r.allowed.length === 0) continue;
    if (r.value && r.allowed.includes(r.value)) reasons.push(`${r.key}: ${r.value}`);
    else ok = false;
  }
  return { ok, reasons };
}
