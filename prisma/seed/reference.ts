import type { PrismaClient } from "@prisma/client";
import { SITE_LOGBOOK_BUILDING } from "../../src/lib/cidb-official";
import { NDIP_CIVIL, NDIP_CIVIL_SUPPORTING_EVIDENCE, NDIP_CIVIL_WORK_ACTIVITIES, SACQSP_AREAS, SACQSP_RULES } from "../../src/lib/official-logbooks";

/** Planning total for the SACQSP areas; the benchmark percentages are official. */
const SACQSP_PLANNING_HOURS = 2400;

/** Partners a learner can consent to. Upserted, never deleted. */
export const PARTNERS = [
  { id: "p-cidb", code: "CIDB", name: "Construction Industry Development Board (cidb)", type: "CIDB", description: "Owner of the LMS and the BUILD Standards", sharedData: "Owner of the platform" },
  { id: "p-cbe-bnl", code: "CBE-BNL", name: "CBE - Built Environment National Logbook (BNL)", type: "CBE", description: "Council for the Built Environment national candidacy tracking", sharedData: "Learner number, category, discipline and verified logbook summary (no name, ID or contact details)" },
  { id: "p-ecsa", code: "ECSA", name: "Engineering Council of South Africa (ECSA)", type: "PROFESSIONAL_BODY", description: "Statutory council for engineering registration", sharedData: "Verified Portfolio of Evidence for registration application" },
  { id: "p-sacpcmp", code: "SACPCMP", name: "SA Council for the Project and Construction Management Professions", type: "PROFESSIONAL_BODY", description: "Construction managers, project managers, H&S professionals", sharedData: "Verified Portfolio of Evidence for registration application" },
  { id: "p-sacqsp", code: "SACQSP", name: "SA Council for the Quantity Surveying Profession (SACQSP)", type: "PROFESSIONAL_BODY", description: "Quantity surveying registration (APC)", sharedData: "Verified Portfolio of Evidence for APC application" },
  { id: "p-tut", code: "TUT", name: "Tshwane University of Technology - WIL Office", type: "UNIVERSITY", description: "Work-integrated learning coordination", sharedData: "WIL hours and mentor sign-offs only" },
  { id: "p-tvet", code: "TSTVET", name: "Tshwane South TVET College", type: "TVET", description: "Public TVET college (artisan learners)", sharedData: "Trade logbook progress only" },
  { id: "p-ceta", code: "CETA", name: "Construction Education and Training Authority (CETA)", type: "SETA", description: "Construction SETA - learnership registration", sharedData: "Learnership registration status and completion" },
  { id: "p-contractors", code: "JOBS", name: "Contractors (job matching)", type: "CONTRACTORS", description: "Vacancy board", sharedData: "Anonymous profile (discipline, level, province) until you express interest" },
] as const;

export function logbookTemplates() {
  const siteOutcomes = SITE_LOGBOOK_BUILDING.map((s, i) => ({
    code: s.code,
    title: s.title.replace(/^Section \d: /, "").replace("Evaluation - ", ""),
    targetHours: [80, 240, 160, 200, 520, 200][i]!,
  }));
  return [
    { id: "t-cidb-bld", code: "CIDB-LSL-BLD", name: "cidb Learner Site Logbook - Building (Bricklaying)", kind: "TRADE", issuerId: "p-cidb", discipline: "Building / Bricklaying", requiredHours: 1400, outcomes: JSON.stringify(siteOutcomes), guidance: "Official cidb Learner Site Logbook: site readiness plus five technical skill sections. Supervisor rates each focus area 1-4 (Not even close, Some way to go, We getting there, We are there)." },
    { id: "t-tut-civ", code: "TUT-WIL-CIV", name: "TUT Diploma in Civil Engineering - WIL Logbook (P1/P2)", kind: "UOT_WIL", issuerId: "p-tut", discipline: "Civil Engineering", requiredHours: 960, outcomes: JSON.stringify([
      { code: "W1", title: "Site surveying and setting out", targetHours: 160 },
      { code: "W2", title: "Materials testing and quality control", targetHours: 160 },
      { code: "W3", title: "Construction supervision", targetHours: 240 },
      { code: "W4", title: "Design office and drawings", targetHours: 160 },
      { code: "W5", title: "Health, safety and environment", targetHours: 80 },
      { code: "W6", title: "Project administration and reporting", targetHours: 160 },
    ]), guidance: "UoT work-integrated learning: P1 and P2 each require a signed weekly log and a mentor evaluation." },
    { id: "t-ecsa-cet", code: "ECSA-CET-TE", name: "ECSA Candidate Engineering Technologist - Training and Experience", kind: "PROFESSIONAL_BODY", issuerId: "p-ecsa", discipline: "Civil Engineering", requiredHours: 3000, outcomes: JSON.stringify([
      { code: "O1", title: "Define, investigate and analyse broadly-defined problems", targetHours: 300 },
      { code: "O2", title: "Design or develop solutions", targetHours: 400 },
      { code: "O3", title: "Comprehend and apply engineering knowledge", targetHours: 300 },
      { code: "O4", title: "Manage part or all of engineering activities", targetHours: 400 },
      { code: "O5", title: "Communicate clearly with others", targetHours: 200 },
      { code: "O6", title: "Impacts of engineering activity", targetHours: 200 },
      { code: "O7", title: "Meet legal and regulatory requirements", targetHours: 300 },
      { code: "O8", title: "Conduct engineering activities ethically", targetHours: 200 },
      { code: "O9", title: "Exercise sound judgement", targetHours: 200 },
      { code: "O10", title: "Responsibility for own work and decisions", targetHours: 200 },
      { code: "O11", title: "Independent learning activities", targetHours: 300 },
    ]), guidance: "ECSA competency standard: eleven outcomes, evidence at the responsibility level expected for registration. Registration pack (ECSA Board Notice 80 of 2013): Forms B1.1/B1.2, B1.3, an Experience Report B2.1 per period, Summary B2.2, Engineering Report B2.3, B18 if applicable, Referee Reports B4 and IPD Report B5; three years of approved experience, at least one in a position of responsibility." },
    // Areas and benchmark shares from the SACQSP Letter of Undertaking (cidb, 29 Nov 2026). requiredHours is a Team MHILE planning value.
    { id: "t-sacqsp", code: "SACQSP-APC", name: "SACQSP Candidate Quantity Surveyor - APC Logbook", kind: "PROFESSIONAL_BODY", issuerId: "p-sacqsp", discipline: "Quantity Surveying", requiredHours: SACQSP_PLANNING_HOURS, outcomes: JSON.stringify(SACQSP_AREAS.map((a, i) => ({
      code: `Q${i + 1}`,
      title: `${a.title} (${a.benchmarkPct}%)`,
      targetHours: Math.round((SACQSP_PLANNING_HOURS * a.benchmarkPct) / 100),
      activities: a.items.map((it) => ({ code: it.code, title: it.applies === "GENERAL" ? `${it.title} (general construction only)` : it.applies === "ENGINEERING" ? `${it.title} (engineering only)` : it.title, group: `${a.code} ${a.title}` })),
    }))), guidance: `SACQSP Assessment of Professional Competence. Supervisor: ${SACQSP_RULES.supervisor} Diary in hours, countersigned weekly; logbook countersigned monthly and submitted quarterly; interim report at ${SACQSP_RULES.cadence.interimSubmission}, final at ${SACQSP_RULES.cadence.finalSubmission}. At least ${SACQSP_RULES.minHoursInSouthAfrica} h in South Africa and ${SACQSP_RULES.minHoursTakingOff} h of taking off (4.4).` },
    { id: "t-qcto-elec", code: "QCTO-671101", name: "QCTO Electrician - Workplace Logbook (Trade 671101)", kind: "TRADE", issuerId: "p-tvet", discipline: "Electrician (Trade)", requiredHours: 1600, outcomes: JSON.stringify([
      { code: "E1", title: "Install wiring of premises (SANS 10142-1)", targetHours: 400 },
      { code: "E2", title: "Install and maintain motors and control gear", targetHours: 300 },
      { code: "E3", title: "Fault finding and repairs", targetHours: 300 },
      { code: "E4", title: "Testing, inspection and Certificate of Compliance", targetHours: 300 },
      { code: "E5", title: "OHS Act and electrical safety", targetHours: 300 },
    ]), guidance: "Artisan trade logbook; supervisor must be a qualified electrician with 3+ years trade experience." },
    // Statement of Work Experience shared by cidb on 29 Nov 2026. The WA/SE codes and the "at least 10 work activities" rule are official;
    // the hour targets are Team MHILE planning values because the logbook counts signed activities, not hours.
    { id: "t-ndip-civ", code: "NDIP-CIV-67043", name: "National N Diploma: Engineering Studies: Civil Engineering - Statement of Work Experience (SAQA 90674)", kind: "TVET_WIL", issuerId: "p-tvet", discipline: "Civil Engineering", requiredHours: 960, outcomes: JSON.stringify([
      { code: "WA", title: "Scope of work experience - at least 10 activities in your specialisation", targetHours: 720, minActivities: NDIP_CIVIL.minWorkActivities, activities: NDIP_CIVIL_WORK_ACTIVITIES },
      { code: "SE", title: "Supporting evidence SE0101 - SE0115", targetHours: 240, minActivities: NDIP_CIVIL_SUPPORTING_EVIDENCE.length, activities: NDIP_CIVIL_SUPPORTING_EVIDENCE },
    ]), guidance: `${NDIP_CIVIL.title} (SAQA ${NDIP_CIVIL.saqaQualificationId} / programme ${NDIP_CIVIL.saqaLearningProgrammeId}, NQF ${NDIP_CIVIL.nqfLevel}). Pick the official activity code for each entry. Complete at least ${NDIP_CIVIL.minWorkActivities} work activities related to your specialisation (${NDIP_CIVIL.specialisations.join(", ")}) and the supporting evidence items; each is dated and signed by your supervisor.` },
  ];
}

/** Idempotent reference rows. Does not create, update, or delete users. */
export async function seedReference(prisma: PrismaClient) {
  const usersBefore = await prisma.user.count();
  for (const partner of PARTNERS) {
    const data = { ...partner };
    await prisma.partner.upsert({ where: { id: partner.id }, create: data, update: data });
  }
  for (const template of logbookTemplates()) {
    await prisma.logbookTemplate.upsert({ where: { id: template.id }, create: template, update: template });
  }
  const usersAfter = await prisma.user.count();
  if (usersAfter !== usersBefore) throw new Error("seed:reference changed user rows.");
  return { partners: PARTNERS.length, templates: logbookTemplates().length, users: usersAfter };
}
