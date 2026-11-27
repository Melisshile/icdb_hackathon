// Structures transcribed from the official cidb supporting documents (briefing pack, 27 Nov 2026):
//  - Learner Logbook Building.docx  (cidb Learner Site Logbook: site readiness + technical skill rubric)
//  - Form A2 Baseline Training Plan V3 2026 / PSP 2026 V5
//  - Form A3 Interim Compliance Training Report / Form A5 Final Training Report
//  - Form A4 Supervisor Agreement
//  - Practice Guideline 1a/1b (Sept 2026): reporting deadlines and supervision rules

export const RATING_SCALE = [
  { value: 1, label: "Not even close" },
  { value: 2, label: "Some way to go" },
  { value: 3, label: "We getting there" },
  { value: 4, label: "We are there" },
] as const;

export type RubricSection = { code: string; title: string; group: "Site Readiness" | "Technical Skill"; items: string[] };

export const SITE_LOGBOOK_BUILDING: RubricSection[] = [
  {
    code: "SR",
    group: "Site Readiness",
    title: "Evaluation - Site Readiness",
    items: [
      "Learner's attitude and commitment - has the right attitude and has displayed commitment towards performing onsite",
      "Physical fitness - able to perform at full pace for the working day",
      "Time management - respects and manages time to complete tasks in the allocated timeframe",
      "High self-confidence - displays self-belief to complete the task given",
      "Has completed all activities as per the preparation brief by the supervisor",
      "Has the ability to resolve problems encountered during the construction activities",
    ],
  },
  {
    code: "S1",
    group: "Technical Skill",
    title: "Section 1: Work Organization and Management",
    items: [
      "Follow health, safety and environment standards, rules and regulations",
      "Select and use personal protective equipment including safety footwear, ear and eye protection",
      "Select, use, care, maintain and store all tools and equipment safely",
      "Select, use and store all materials safely",
      "Plan and maintain the work area to maximize efficiency",
      "Work efficiently and check progress and outcomes regularly",
      "Establish and maintain high quality standards and working processes",
      "Identify problems promptly and manage their resolution",
    ],
  },
  {
    code: "S2",
    group: "Technical Skill",
    title: "Section 2: Interpretation of Drawings",
    items: [
      "Accurately interpret all plans, elevations, sections and enlarged details",
      "Identify horizontal and vertical key dimensions and all angles",
      "Identify curved work and mortar joint finishes",
      "Interpret all project features and their required construction methods",
      "Establish any features that need special equipment or templates and source these",
      "Identify drawing errors or items that require clarification",
      "Determine and check quantities of materials required to build specified projects",
      "Measure and calculate accurately",
    ],
  },
  {
    code: "S3",
    group: "Technical Skill",
    title: "Section 3: Setting Out and Measurement",
    items: [
      "Visualize and think through the project, identifying potential challenges early and take preventative action",
      "Set out the locations, starting points and lines of projects according to plans and specifications",
      "Set out highly technical designs (brick-on-end, brick-on-edge, curved, archways, corbelling, decorative bonding)",
      "Accurately interpret dimensions from drawings and set out the design within a given tolerance",
      "Check all horizontal and vertical angles",
      "Lay first course of bricks to check all angles, curves and dimensions are correct",
      "Produce any templates / building aids that may be helpful when constructing",
      "Set out datum points of reference for the project",
    ],
  },
  {
    code: "S4",
    group: "Technical Skill",
    title: "Section 4: Construction",
    items: [
      "Construct projects in accordance with drawings provided",
      "Construct template or arch supports to meet the design requirements",
      "Select bricks which are true to shape and angle and reject bricks which are chipped",
      "Construct the brickwork, maintaining accuracy in dimension within a given tolerance",
      "Check dimensions regularly and correct where necessary",
      "Maintain accuracy of levels within a given tolerance",
      "Transfer levels accurately",
      "Ensure the top course is flat and smooth",
      "Check the underside of projecting brickwork is level",
      "Maintain accuracy in plumb within a given tolerance",
      "Check the quality of materials",
      "Maintain accuracy of horizontal, vertical or diagonal alignments within a given tolerance",
      "Check alignment regularly to ensure all surfaces are flat",
      "Maintain accuracy in angles within a 1mm standard tolerance",
      "Check angles regularly and correct where necessary",
      "Render small components of brickwork to a smooth and consistent finish",
      "Construct basic paving ensuring surfaces are flat and within a given tolerance",
    ],
  },
  {
    code: "S5",
    group: "Technical Skill",
    title: "Section 5: Joint Finishing and Presentation",
    items: [
      "Accurately fulfil the drawing interpretation",
      "Produce brick cuts which are straight and free of chips",
      "Apply joint finishes (raked, round ironed, flushed, recessed) with all joints full and a smooth finish",
      "Produce straight lines which provide sharp edges and a crisp appearance",
      "Clean the brickwork to remove trowel marks, smudges and debris",
      "Leave the work area in a suitable condition for inspection and subsequent work",
      "Report positive and negative variances in the work process and results, with their implications",
      "Organize waste material so that it can be disposed of or recycled efficiently",
    ],
  },
];

export const FREQUENCIES = ["Daily", "Weekly", "Monthly", "Once-off"] as const;

/** Form A3 / A5 "Supporting documents available on request (Yes, No or N/A)" columns, in official order */
export const A3_SUPPORTING_DOCS = [
  { key: "trainingPlan", label: "Training Plan" },
  { key: "attendanceRegister", label: "Attendance Register" },
  { key: "signedLogbooks", label: "Signed Logbooks/POE" },
  { key: "entryMedical", label: "Entry Medical Assessments" },
  { key: "exitMedical", label: "Exit Medical Assessment" },
  { key: "summativeAssessment", label: "Conducted Sumative Assessment" },
  { key: "siteInduction", label: "Site Induction" },
  { key: "hsInduction", label: "Health and Saftey Induction" },
  { key: "setaRegistered", label: "Registered with Relevant SETA" },
  { key: "ppeRegister", label: "PPE Register" },
  { key: "cidbRegistered", label: "Register Beneficiaries with CIDB" },
] as const;
export type DocKey = (typeof A3_SUPPORTING_DOCS)[number]["key"];
export type DocValue = "Yes" | "No" | "N/A";

/** Form A3 "Ethnic Group" columns */
export const A3_ETHNIC = ["Black", "White", "Coloured", "Indian", "Other"] as const;

/** Map PersonUpload "Equity" values to the Form A3 ethnic-group tick columns */
export function equityToA3(equity: string | null | undefined): (typeof A3_ETHNIC)[number] {
  switch (equity) {
    case "Black: African":
      return "Black";
    case "Black: Coloured":
      return "Coloured";
    case "Black: Indian/Asian":
      return "Indian";
    case "White":
      return "White";
    default:
      return "Other";
  }
}

/** Form A4 Supervisor / Learner Agreement responsibilities (verbatim lists) */
export const A4_SUPERVISOR_RESPONSIBILITIES = [
  "stimulating a passion for construction",
  "sharing technical and practical knowledge",
  "fostering the development of technical and leadership skills",
  "facilitating networking within the working community",
  "instilling an expectation of personal growth and learning by the Learner",
  "developing knowledge and understanding in the areas of health, safety, environment, quality and production",
  "inculcating professionalism and a desire for continual improvement by the Learner",
  "creating a nurturing relationship that instils a sense of discipline and professional pride",
  "giving constructive feedback and",
  "signing the Learners logbook.",
];

export const A4_LEARNER_RESPONSIBILITIES = [
  "adhere to the Host Employer's onsite rules and policies",
  "have an expectation of personal growth and learning",
  "to be enthusiastic and motivated",
  "to be open and accept supervision from the Supervisor and other colleagues",
  "to develop a thorough understanding of health, safety, environment, quality and production",
  "to have a positive attitude",
  "to display a strong sense of discipline and to be conscious of time",
  "to operate within the team",
  "to take the time to learn and practice new skills",
  "to make time to fill in your logbook and obtain the Supervisor's signature for completed tasks",
];

/** Form A2 class-of-works designations as printed on the form */
export const A2_DESIGNATIONS = [
  { label: "Civil Eng.", code: "CE" },
  { label: "General Building", code: "GB" },
  { label: "Electrical Eng.(Building)", code: "EB" },
  { label: "Electrical Eng.(Infrastructure)", code: "EP" },
  { label: "Mechanical Eng.", code: "ME" },
  { label: "Specialist", code: "SW" },
] as const;

export const A2_METHOD_ROWS = [
  { method: 1, label: "Method 1: Skills Programme" },
  { method: 2, label: "Method 2: FET College Graduates / Apprenticeship" },
  { method: 3, label: "Method 3: P1 and P2 learners or a 240 credit qualification" },
  { method: 4, label: "Method 4: Candidacy with 360 credit qualification" },
] as const;

export const ORG_SIZES = {
  SMALL: "Small (1-49 employees)",
  MEDIUM: "Medium (50-149 employees)",
  LARGE: "Large (>=150 employees)",
} as const;

/** Practice Guideline 1a (Sept 2026) contract administration rules used by the compliance engine */
export const PG1A_RULES = {
  a2DueDaysAfterAward: 30, // Form A2 within 30 days of award
  a3MaxIntervalMonths: 3, // Form A3 at intervals not exceeding 3 months
  a5DueDaysAfterCompletion: 30, // Form A5 within 30 days of completion
  maxArtisanLearnersPerSupervisor: 4, // unless NAMB permits otherwise
  minTvetShareMethod2: 0.6, // at least 60% of Method 2 learners from public TVET colleges
  minSupervisorYears: 3,
};
