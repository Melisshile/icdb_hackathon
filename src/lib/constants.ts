// Shared vocabularies. Stored as strings in the database (portable SQLite <-> PostgreSQL).

export const ROLES = ["LEARNER", "MENTOR", "CONTRACTOR", "PARTNER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  LEARNER: "Learner / Student / Candidate",
  MENTOR: "Mentor / Site Supervisor",
  CONTRACTOR: "Contractor / Client",
  PARTNER: "University / Professional body",
  ADMIN: "cidb Administrator",
};

export const ROLE_HOME: Record<Role, string> = {
  LEARNER: "/home",
  MENTOR: "/mentor",
  CONTRACTOR: "/contractor",
  PARTNER: "/partner",
  ADMIN: "/admin",
};

export const LEARNER_TYPES = ["LEARNER", "STUDENT", "CANDIDATE"] as const;
export type LearnerType = (typeof LEARNER_TYPES)[number];
export const LEARNER_TYPE_LABEL: Record<LearnerType, string> = {
  LEARNER: "Learner (trade / occupational)",
  STUDENT: "Student (UoT / TVET WIL)",
  CANDIDATE: "Candidate (professional registration)",
};
export const LEARNER_TYPE_HINT: Record<LearnerType, string> = {
  LEARNER: "Apprentice or occupational learner working towards a trade or QCTO qualification",
  STUDENT: "Diploma or degree student who needs work-integrated learning (WIL) hours",
  CANDIDATE: "Graduate working towards registration with ECSA, SACPCMP, SACQSP or another council",
};

export const DISCIPLINES = [
  "Civil Engineering",
  "Electrical Engineering",
  "Quantity Surveying",
  "Construction Management",
  "Building / Bricklaying",
  "Plumbing",
  "Electrician (Trade)",
  "Architecture",
] as const;

export const LEVELS = [
  "NQF 2-4 (Occupational / Trade)",
  "TVET N4-N6",
  "Diploma (NQF 6)",
  "Degree (NQF 7-8)",
  "Candidate (post-graduate)",
] as const;

export const PROVINCES = [
  "Gauteng",
  "Limpopo",
  "Eastern Cape",
  "KwaZulu-Natal",
  "Mpumalanga",
  "Western Cape",
  "North West",
  "Free State",
  "Northern Cape",
] as const;

export const GENDERS = ["Female", "Male", "Prefer not to say"] as const;

export const ENTRY_STATUS = ["PENDING", "APPROVED", "REVISION", "REJECTED"] as const;
export type EntryStatus = (typeof ENTRY_STATUS)[number];
export const ENTRY_STATUS_LABEL: Record<EntryStatus, string> = {
  PENDING: "Waiting for mentor",
  APPROVED: "Verified",
  REVISION: "Changes requested",
  REJECTED: "Rejected",
};

export const DECISIONS = ["APPROVED", "REVISION", "REJECTED"] as const;
export type Decision = (typeof DECISIONS)[number];

/** BUILD Standard for Developing Skills (GG 54575, 24 April 2026) Table 2 percentage factors */
export const CLASS_OF_WORKS: Record<string, { label: string; pf: number }> = {
  CE: { label: "Civil engineering", pf: 0.0025 },
  EB: { label: "Electrical engineering works (buildings)", pf: 0.0025 },
  EP: { label: "Electrical engineering works (infrastructure)", pf: 0.0025 },
  GB: { label: "General building", pf: 0.005 },
  ME: { label: "Mechanical engineering works", pf: 0.0025 },
  SW: { label: "Specialist works", pf: 0.0025 },
  PS: { label: "Professional services (fees)", pf: 0.02 },
};

/** Table 3: notional monthly cost of a training opportunity (Rand) */
export const NOTIONAL_COST: Record<string, { method: number; label: string; unemployed: number; employed: number | null }> = {
  M1_OCC: { method: 1, label: "Method 1 - Occupational qualification", unemployed: 8000, employed: 3000 },
  M2_TVET: { method: 2, label: "Method 2 - TVET college graduate", unemployed: 10000, employed: null },
  M2_APP: { method: 2, label: "Method 2 - Apprenticeship", unemployed: 11000, employed: 4000 },
  M3_WIL: { method: 3, label: "Method 3 - P1/P2 or 240-credit WIL", unemployed: 18000, employed: null },
  M4_360: { method: 4, label: "Method 4 - Candidate, 360 credits", unemployed: 22000, employed: 7000 },
  M4_480: { method: 4, label: "Method 4 - Candidate, 480+ credits", unemployed: 25000, employed: 7000 },
};

export const EMPLOYED_CAP = 0.33; // 3.2.2: employed learners may not exceed 33% of the CSDG

export const CONTRACTOR_PARTNER_ID = "p-contractors";
export const BNL_PARTNER_ID = "p-cbe-bnl";
