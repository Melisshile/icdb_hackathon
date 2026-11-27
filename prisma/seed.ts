/**
 * Idempotent seed: wipes and recreates anonymised, fictional South African sample data.
 * No real learner data is used (Spec SEC-4). Run: npm run seed
 */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { audit } from "../src/lib/audit";
import { signOffDigest } from "../src/lib/signoff";
import { hashId, maskId } from "../src/lib/said";
import { SITE_LOGBOOK_BUILDING, A3_SUPPORTING_DOCS } from "../src/lib/cidb-official";
import { bnlUpsert, bnlApiKey } from "../src/lib/bnl-mock";
import { activeLearnerKey } from "../src/lib/placement";

const prisma = new PrismaClient();
const NOW = new Date();
const DAY = 86400000;
const UPLOADS = join(process.cwd(), "storage", "uploads");

// Deterministic PRNG so every run produces the same demo story
let seedState = 20261201;
function rnd() {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
}
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY);
const d = (s: string) => new Date(s + "T08:00:00+02:00");

/** Build a valid (Luhn) but fictional SA ID number */
function fakeSaId(yy: number, mm: number, dd: number, male: boolean, n: number) {
  const seq = String((male ? 5000 : 1000) + (n % 3999)).padStart(4, "0");
  const base = `${String(yy).padStart(2, "0")}${String(mm).padStart(2, "0")}${String(dd).padStart(2, "0")}${seq}08`;
  for (let c = 0; c <= 9; c++) {
    const id = base + c;
    let sum = 0;
    for (let i = 0; i < 13; i++) {
      let v = Number(id[i]);
      if (i % 2 === 1) {
        v *= 2;
        if (v > 9) v -= 9;
      }
      sum += v;
    }
    if (sum % 10 === 0) return id;
  }
  throw new Error("no checksum");
}

function svgPhoto(title: string, sub: string, hue: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue},45%,72%)"/><stop offset="1" stop-color="hsl(${hue},35%,45%)"/></linearGradient></defs>
<rect width="640" height="420" fill="url(#g)"/>
<rect y="290" width="640" height="130" fill="hsl(30,25%,38%)"/>
${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${80 + c * 54 + (r % 2) * 27}" y="${150 + r * 24}" width="50" height="20" fill="hsl(12,55%,${42 + ((r + c) % 3) * 5}%)" stroke="#e8dccb" stroke-width="3"/>`).join("")).join("")}
<rect x="0" y="0" width="640" height="56" fill="rgba(11,31,58,.82)"/>
<text x="20" y="35" font-family="Arial" font-size="22" fill="#fff" font-weight="bold">${title}</text>
<text x="20" y="400" font-family="Arial" font-size="16" fill="#fff">${sub} - sample evidence (anonymised)</text>
</svg>`;
}

async function pdfDoc(title: string, lines: string[]) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const f = await pdf.embedFont(StandardFonts.Helvetica);
  const b = await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText(title, { x: 50, y: 780, size: 16, font: b, color: rgb(0.04, 0.12, 0.23) });
  lines.forEach((l, i) => page.drawText(l, { x: 50, y: 750 - i * 18, size: 11, font: f }));
  page.drawText("Sample document - anonymised hackathon data", { x: 50, y: 40, size: 8, font: f });
  return Buffer.from(await pdf.save());
}

function writeUpload(name: string, buf: Buffer) {
  writeFileSync(join(UPLOADS, name), buf);
  return { storedName: name, sha256: createHash("sha256").update(buf).digest("hex"), size: buf.length, bytes: buf };
}

async function wipe() {
  // child -> parent order
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.poeExport.deleteMany();
  await prisma.integrationEvent.deleteMany();
  await prisma.bnlMockRecord.deleteMany();
  await prisma.consent.deleteMany();
  await prisma.interest.deleteMany();
  await prisma.vacancy.deleteMany();
  await prisma.signOff.deleteMany();
  await prisma.evidence.deleteMany();
  await prisma.logbookEntry.deleteMany();
  await prisma.siteEvaluation.deleteMany();
  await prisma.complianceReport.deleteMany();
  await prisma.importBatch.deleteMany();
  await prisma.placement.deleteMany();
  await prisma.otpChallenge.deleteMany();
  await prisma.user.updateMany({ data: { mentorId: null } });
  await prisma.user.deleteMany();
  await prisma.logbookTemplate.deleteMany();
  await prisma.project.deleteMany();
  await prisma.contractor.deleteMany();
  await prisma.partner.deleteMany();
  mkdirSync(UPLOADS, { recursive: true });
  for (const f of readdirSync(UPLOADS)) if (f !== ".gitkeep") unlinkSync(join(UPLOADS, f));
}

function assertSeedAllowed() {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("postgres") && process.env.SEED_RESET !== "yes") {
    throw new Error("Refusing to wipe a Postgres database. Set SEED_RESET=yes to load demo personas. That deletes every row, including real registrations.");
  }
}

async function main() {
  assertSeedAllowed();
  console.log("Seeding cidb LMS sample data...");
  await wipe();

  // ---------- Partners ----------
  const partners = [
    { id: "p-cidb", code: "CIDB", name: "Construction Industry Development Board (cidb)", type: "CIDB", description: "Owner of the LMS and the BUILD Standards", sharedData: "Owner of the platform" },
    { id: "p-cbe-bnl", code: "CBE-BNL", name: "CBE - Built Environment National Logbook (BNL)", type: "CBE", description: "Council for the Built Environment national candidacy tracking", sharedData: "Learner number, category, discipline and verified logbook summary (no name, ID or contact details)" },
    { id: "p-ecsa", code: "ECSA", name: "Engineering Council of South Africa (ECSA)", type: "PROFESSIONAL_BODY", description: "Statutory council for engineering registration", sharedData: "Verified Portfolio of Evidence for registration application" },
    { id: "p-sacpcmp", code: "SACPCMP", name: "SA Council for the Project and Construction Management Professions", type: "PROFESSIONAL_BODY", description: "Construction managers, project managers, H&S professionals", sharedData: "Verified Portfolio of Evidence for registration application" },
    { id: "p-sacqsp", code: "SACQSP", name: "SA Council for the Quantity Surveying Profession (SACQSP)", type: "PROFESSIONAL_BODY", description: "Quantity surveying registration (APC)", sharedData: "Verified Portfolio of Evidence for APC application" },
    { id: "p-tut", code: "TUT", name: "Tshwane University of Technology - WIL Office", type: "UNIVERSITY", description: "Work-integrated learning coordination", sharedData: "WIL hours and mentor sign-offs only" },
    { id: "p-tvet", code: "TSTVET", name: "Tshwane South TVET College", type: "TVET", description: "Public TVET college (artisan learners)", sharedData: "Trade logbook progress only" },
    { id: "p-ceta", code: "CETA", name: "Construction Education and Training Authority (CETA)", type: "SETA", description: "Construction SETA - learnership registration", sharedData: "Learnership registration status and completion" },
    { id: "p-contractors", code: "JOBS", name: "Contractors (job matching)", type: "CONTRACTORS", description: "Vacancy board", sharedData: "Anonymous profile (discipline, level, province) until you express interest" },
  ];
  await prisma.partner.createMany({ data: partners });

  // ---------- Logbook templates (LOG-2) ----------
  const siteOutcomes = SITE_LOGBOOK_BUILDING.map((s, i) => ({ code: s.code, title: s.title.replace(/^Section \d: /, "").replace("Evaluation - ", ""), targetHours: [80, 240, 160, 200, 520, 200][i]! }));
  const templates = [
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
    ]), guidance: "ECSA competency standard: eleven outcomes, evidence at the responsibility level expected for registration." },
    { id: "t-sacqsp", code: "SACQSP-APC", name: "SACQSP Candidate Quantity Surveyor - APC Logbook", kind: "PROFESSIONAL_BODY", issuerId: "p-sacqsp", discipline: "Quantity Surveying", requiredHours: 2400, outcomes: JSON.stringify([
      { code: "Q1", title: "Measurement and quantification", targetHours: 500 },
      { code: "Q2", title: "Cost planning and estimating", targetHours: 450 },
      { code: "Q3", title: "Contract documentation", targetHours: 400 },
      { code: "Q4", title: "Tendering and procurement", targetHours: 350 },
      { code: "Q5", title: "Contract administration and final accounts", targetHours: 450 },
      { code: "Q6", title: "Professional practice and ethics", targetHours: 250 },
    ]), guidance: "SACQSP Assessment of Professional Competence: logbook signed by a registered PrQS mentor." },
    { id: "t-qcto-elec", code: "QCTO-671101", name: "QCTO Electrician - Workplace Logbook (Trade 671101)", kind: "TRADE", issuerId: "p-tvet", discipline: "Electrician (Trade)", requiredHours: 1600, outcomes: JSON.stringify([
      { code: "E1", title: "Install wiring of premises (SANS 10142-1)", targetHours: 400 },
      { code: "E2", title: "Install and maintain motors and control gear", targetHours: 300 },
      { code: "E3", title: "Fault finding and repairs", targetHours: 300 },
      { code: "E4", title: "Testing, inspection and Certificate of Compliance", targetHours: 300 },
      { code: "E5", title: "OHS Act and electrical safety", targetHours: 300 },
    ]), guidance: "Artisan trade logbook; supervisor must be a qualified electrician with 3+ years trade experience." },
  ];
  await prisma.logbookTemplate.createMany({ data: templates });

  // ---------- Contractors & projects ----------
  await prisma.contractor.createMany({
    data: [
      { id: "c-ubuntu", name: "Ubuntu Build & Civils (Pty) Ltd", cidbGrade: "7GB PE", crsNumber: "10045821", orgSize: "MEDIUM", contactName: "Mr S. Dlamini", contactDesignation: "Construction Manager", contactEmail: "sdlamini@ubuntubuild.example", province: "Gauteng" },
      { id: "c-masakhane", name: "Masakhane Civils JV", cidbGrade: "8CE PE", crsNumber: "10078344", orgSize: "LARGE", contactName: "Ms N. Gqoba", contactDesignation: "Skills Development Manager", contactEmail: "ngqoba@masakhane.example", province: "Eastern Cape" },
      { id: "c-lebowa", name: "Lebowa Electrical Works (Pty) Ltd", cidbGrade: "6EP", crsNumber: "10102217", orgSize: "SMALL", contactName: "Mr K. Ramaphoko", contactDesignation: "Director", contactEmail: "kramaphoko@lebowaelec.example", province: "Limpopo" },
      { id: "c-tdp", name: "Tshwane Design Partners Inc.", cidbGrade: "PSP", crsNumber: "PSP-0031870", orgSize: "SMALL", contactName: "Ms A. Botha", contactDesignation: "Principal Engineer", contactEmail: "abotha@tdp.example", province: "Gauteng" },
    ],
  });

  const projects = [
    { id: "pr-giyani", contractNumber: "LDPWRI-T-2026/014", name: "Giyani Primary School Additions", description: "8 classrooms, ablutions and admin block", client: "Limpopo Department of Public Works, Roads and Infrastructure", province: "Limpopo", municipality: "Greater Giyani", classOfWorks: "GB", contractValue: 65_700_000, durationMonths: 12, awardDate: d("2026-02-02"), startDate: d("2026-03-02"), contractorId: "c-ubuntu", sipNumber: null, sipProjectCode: null },
    { id: "pr-tshwane", contractNumber: "CoT-WS-2026-0412", name: "Tshwane Bulk Water Pipeline Upgrade - Phase 2", description: "12.4 km of 900 mm steel bulk water main and two pressure-reducing stations", client: "City of Tshwane Metropolitan Municipality", province: "Gauteng", municipality: "City of Tshwane Metro", classOfWorks: "CE", contractValue: 480_000_000, durationMonths: 18, awardDate: d("2026-01-12"), startDate: d("2026-02-09"), contractorId: "c-ubuntu", sipNumber: "SIP 18", sipProjectCode: "SIP18-GP-0042" },
    { id: "pr-ethekwini", contractNumber: "ETH-HS-2025-221", name: "eThekwini Integrated Housing Phase 3", description: "320 BNG units, internal roads and stormwater", client: "eThekwini Metropolitan Municipality", province: "KwaZulu-Natal", municipality: "eThekwini Metro", classOfWorks: "GB", contractValue: 40_500_000, durationMonths: 10, awardDate: d("2025-09-15"), startDate: d("2025-10-13"), contractorId: "c-ubuntu", sipNumber: null, sipProjectCode: null, status: "COMPLETED" },
    { id: "pr-mtentu", contractNumber: "SANRAL-N.002-200-2026/1", name: "N2 Wild Coast - Mtentu Interchange Drainage", description: "Culverts, subsoil drainage and access roads", client: "South African National Roads Agency (SANRAL)", province: "Eastern Cape", municipality: "Ingquza Hill", classOfWorks: "CE", contractValue: 1_840_000_000, durationMonths: 24, awardDate: d("2026-03-20"), startDate: d("2026-04-20"), contractorId: "c-masakhane", sipNumber: "SIP 3", sipProjectCode: "SIP03-EC-N2WC" },
    { id: "pr-polokwane", contractNumber: "PLK-ELEC-2026-07", name: "Polokwane Seshego Substation Reticulation", description: "11 kV reticulation, mini-subs and 1 400 connections", client: "Polokwane Local Municipality", province: "Limpopo", municipality: "Polokwane", classOfWorks: "EP", contractValue: 148_200_000, durationMonths: 14, awardDate: d("2026-04-06"), startDate: d("2026-05-04"), contractorId: "c-lebowa", sipNumber: null, sipProjectCode: null },
    { id: "pr-mthatha", contractNumber: "ECDOH-2026-118", name: "Mthatha Regional Hospital Electrical Retrofit", description: "LED retrofit, standby generation and DB replacement", client: "Eastern Cape Department of Health", province: "Eastern Cape", municipality: "King Sabata Dalindyebo", classOfWorks: "EB", contractValue: 36_300_000, durationMonths: 12, awardDate: d("2026-06-01"), startDate: d("2026-07-01"), contractorId: "c-lebowa", sipNumber: null, sipProjectCode: null },
    { id: "pr-brt", contractNumber: "JDA-PS-2026-033", name: "Rea Vaya BRT Depot - Design and Site Supervision", description: "Professional services: design and construction monitoring", client: "Johannesburg Development Agency", province: "Gauteng", municipality: "Johannesburg Metro", classOfWorks: "PS", contractValue: 5_600_000, durationMonths: 12, awardDate: d("2026-03-02"), startDate: d("2026-04-01"), contractorId: "c-tdp", sipNumber: null, sipProjectCode: null },
  ];
  for (const p of projects) await prisma.project.create({ data: { ...p, status: p.status ?? "ACTIVE" } });

  // ---------- Staff users ----------
  const admin = await prisma.user.create({ data: { id: "u-admin", role: "ADMIN", name: "Naledi Khumalo", title: "cidb LMS Administrator", email: "admin@cidb.demo", eligibilityStatus: "VERIFIED", registeredVia: "SEED" } });
  const mentors = {
    vanwyk: await prisma.user.create({ data: { id: "u-m-vanwyk", role: "MENTOR", name: "Pieter van Wyk", title: "PrQS", registrationNumber: "SACQSP PrQS 4471 (sample)", email: "mentor.qs@lms.demo", phone: "+27820000101", yearsExperience: 14, eligibilityStatus: "VERIFIED", registeredVia: "SEED", professionalBodyId: "p-sacqsp", contractorId: "c-ubuntu" } }),
    mahlangu: await prisma.user.create({ data: { id: "u-m-mahlangu", role: "MENTOR", name: "Nomsa Mahlangu", title: "Pr Tech Eng", registrationNumber: "ECSA 201890312 (sample)", email: "mentor.civil@lms.demo", phone: "+27820000102", yearsExperience: 11, eligibilityStatus: "VERIFIED", registeredVia: "SEED", professionalBodyId: "p-ecsa", contractorId: "c-ubuntu" } }),
    nkosi: await prisma.user.create({ data: { id: "u-m-nkosi", role: "MENTOR", name: "Themba Nkosi", title: "Master Bricklayer (Red Seal)", registrationNumber: "Trade test 2009 (sample)", email: "supervisor.build@lms.demo", phone: "+27820000103", yearsExperience: 17, isArtisan: true, eligibilityStatus: "VERIFIED", registeredVia: "SEED", contractorId: "c-ubuntu" } }),
    mokoena: await prisma.user.create({ data: { id: "u-m-mokoena", role: "MENTOR", name: "Johannes Mokoena", title: "Qualified Electrician", registrationNumber: "DoEL IE 0091 (sample)", email: "supervisor.elec@lms.demo", phone: "+27820000104", yearsExperience: 9, isArtisan: true, eligibilityStatus: "VERIFIED", registeredVia: "SEED", contractorId: "c-lebowa" } }),
    gqeba: await prisma.user.create({ data: { id: "u-m-gqeba", role: "MENTOR", name: "Ayabonga Gqeba", title: "Site Agent", registrationNumber: "SACPCMP Cand. (sample)", email: "supervisor.ec@lms.demo", phone: "+27820000105", yearsExperience: 2, eligibilityStatus: "VERIFIED", registeredVia: "SEED", contractorId: "c-masakhane" } }),
  };
  const contractorUser = await prisma.user.create({ data: { id: "u-contractor", role: "CONTRACTOR", name: "Sibusiso Dlamini", title: "Construction Manager", email: "contractor@ubuntubuild.demo", contractorId: "c-ubuntu", eligibilityStatus: "VERIFIED", registeredVia: "SEED" } });
  await prisma.user.create({ data: { id: "u-contractor2", role: "CONTRACTOR", name: "Kgabo Ramaphoko", title: "Director", email: "contractor@lebowaelec.demo", contractorId: "c-lebowa", eligibilityStatus: "VERIFIED", registeredVia: "SEED" } });
  const partnerTut = await prisma.user.create({ data: { id: "u-partner-tut", role: "PARTNER", name: "Dr Refilwe Molefe", title: "WIL Coordinator, TUT", email: "wil@tut.demo", partnerId: "p-tut", eligibilityStatus: "VERIFIED", registeredVia: "SEED" } });
  await prisma.user.create({ data: { id: "u-partner-sacqsp", role: "PARTNER", name: "Lindiwe Zulu", title: "Registrations Officer, SACQSP", email: "registrations@sacqsp.demo", partnerId: "p-sacqsp", eligibilityStatus: "VERIFIED", registeredVia: "SEED" } });

  // ---------- Learners ----------
  type L = {
    id: string; first: string; surname: string; gender: "Male" | "Female"; equity: string; type: string; discipline: string; level: string; qualification: string;
    province: string; municipality: string; urbanRural: string; templateId: string; mentorId: string; institutionId?: string; institutionName?: string; professionalBodyId?: string;
    project: string; method: number; category: string; trade: string; employed?: boolean; months: number; start: string; publicTvet?: boolean; email?: string; phone?: string; employmentStatus?: string; yy: number;
    entries: number; consent: Record<string, "GIVEN" | "DECLINED" | "WITHDRAWN">; placementStatus?: string;
  };
  const featured: L[] = [
    { id: "u-l-thando", first: "Thando", surname: "Ngcobo", gender: "Female", equity: "Black: African", type: "CANDIDATE", discipline: "Quantity Surveying", level: "Candidate (post-graduate)", qualification: "BSc (Hons) Quantity Surveying (NQF 8)", province: "Limpopo", municipality: "Greater Giyani", urbanRural: "Rural", templateId: "t-sacqsp", mentorId: mentors.vanwyk.id, professionalBodyId: "p-sacqsp", project: "pr-giyani", method: 4, category: "M4_480", trade: "Quantity Surveying", months: 12, start: "2026-03-02", email: "thando@learner.demo", phone: "+27710000001", employmentStatus: "Unemployed", yy: 99, entries: 26, consent: { "p-cbe-bnl": "GIVEN", "p-sacqsp": "GIVEN", "p-tut": "DECLINED", "p-contractors": "GIVEN" } },
    { id: "u-l-lerato", first: "Lerato", surname: "Mokoena", gender: "Female", equity: "Black: African", type: "STUDENT", discipline: "Civil Engineering", level: "Diploma (NQF 6)", qualification: "Diploma in Civil Engineering (TUT) - P1/P2", province: "Gauteng", municipality: "City of Tshwane Metro", urbanRural: "Urban", templateId: "t-tut-civ", mentorId: mentors.mahlangu.id, institutionId: "p-tut", institutionName: "Tshwane University of Technology", project: "pr-tshwane", method: 3, category: "M3_WIL", trade: "Civil Engineering (WIL)", months: 12, start: "2026-02-09", email: "lerato@learner.demo", phone: "+27710000002", employmentStatus: "Unemployed", yy: 3, entries: 22, consent: { "p-cbe-bnl": "GIVEN", "p-tut": "GIVEN", "p-ecsa": "DECLINED", "p-contractors": "GIVEN" } },
    { id: "u-l-sipho", first: "Sipho", surname: "Khoza", gender: "Male", equity: "Black: African", type: "LEARNER", discipline: "Building / Bricklaying", level: "NQF 2-4 (Occupational / Trade)", qualification: "N2 Bricklaying + Occupational Certificate: Bricklayer (in progress)", province: "Limpopo", municipality: "Greater Giyani", urbanRural: "Rural", templateId: "t-cidb-bld", mentorId: mentors.nkosi.id, institutionId: "p-tvet", institutionName: "Tshwane South TVET College", publicTvet: true, project: "pr-giyani", method: 2, category: "M2_APP", trade: "Bricklaying and Plastering", months: 12, start: "2026-03-16", phone: "+27710000003", employmentStatus: "Unemployed", yy: 4, entries: 20, consent: { "p-cbe-bnl": "DECLINED", "p-tvet": "GIVEN", "p-ceta": "GIVEN", "p-contractors": "GIVEN" } },
    { id: "u-l-ayanda", first: "Ayanda", surname: "Zwane", gender: "Male", equity: "Black: African", type: "LEARNER", discipline: "Electrician (Trade)", level: "TVET N4-N6", qualification: "N3 Electrical Engineering, apprenticeship 671101", province: "Limpopo", municipality: "Polokwane", urbanRural: "Urban", templateId: "t-qcto-elec", mentorId: mentors.mokoena.id, institutionName: "Capricorn TVET College", publicTvet: true, project: "pr-polokwane", method: 2, category: "M2_APP", trade: "Electrician", months: 14, start: "2026-05-04", phone: "+27710000004", employmentStatus: "Unemployed", yy: 2, entries: 14, consent: { "p-cbe-bnl": "GIVEN", "p-tvet": "GIVEN", "p-contractors": "GIVEN" } },
  ];

  const FIRST_F = ["Zanele", "Palesa", "Nokuthula", "Kgomotso", "Ntombi", "Mpho", "Boitumelo", "Rendani", "Anathi", "Lindiwe", "Tsakani", "Busisiwe", "Hlengiwe", "Karabo"];
  const FIRST_M = ["Tshepo", "Kagiso", "Lwazi", "Mandla", "Vusi", "Thabiso", "Neo", "Siyabonga", "Tumelo", "Khanyisile", "Musa", "Rofhiwa", "Bongani", "Lebogang"];
  const SURNAMES = ["Mabaso", "Nkuna", "Baloyi", "Maluleke", "Ndlovu", "Mthembu", "Sithole", "Radebe", "Mahlaba", "Mathebula", "Shabangu", "Molefe", "Hlongwane", "Nemukula", "Tshabalala", "Mkhize", "Dube", "Govender", "Pillay", "van der Merwe", "Adams", "Petersen"];
  const generated: L[] = [];
  const profiles = [
    // project, discipline, level, type, template, mentor, method, category, trade, months, province, municipality, start
    ["pr-giyani", "Building / Bricklaying", "NQF 2-4 (Occupational / Trade)", "LEARNER", "t-cidb-bld", mentors.nkosi.id, 2, "M2_APP", "Bricklaying and Plastering", 12, "Limpopo", "Greater Giyani", "2026-03-16"],
    ["pr-giyani", "Building / Bricklaying", "NQF 2-4 (Occupational / Trade)", "LEARNER", "t-cidb-bld", mentors.nkosi.id, 1, "M1_OCC", "Scaffolding (skills programme)", 3, "Limpopo", "Greater Giyani", "2026-04-06"],
    ["pr-tshwane", "Civil Engineering", "Diploma (NQF 6)", "STUDENT", "t-tut-civ", mentors.mahlangu.id, 3, "M3_WIL", "Civil Engineering (WIL)", 12, "Gauteng", "City of Tshwane Metro", "2026-02-09"],
    ["pr-tshwane", "Civil Engineering", "Degree (NQF 7-8)", "CANDIDATE", "t-ecsa-cet", mentors.mahlangu.id, 4, "M4_480", "Civil Engineering", 18, "Gauteng", "City of Tshwane Metro", "2026-03-02"],
    ["pr-tshwane", "Plumbing", "NQF 2-4 (Occupational / Trade)", "LEARNER", "t-cidb-bld", mentors.nkosi.id, 2, "M2_APP", "Pipe laying / Plumbing", 12, "Gauteng", "City of Tshwane Metro", "2026-03-02"],
    ["pr-mtentu", "Civil Engineering", "Diploma (NQF 6)", "STUDENT", "t-tut-civ", mentors.gqeba.id, 3, "M3_WIL", "Civil Engineering (WIL)", 12, "Eastern Cape", "Ingquza Hill", "2026-05-04"],
    ["pr-mtentu", "Building / Bricklaying", "NQF 2-4 (Occupational / Trade)", "LEARNER", "t-cidb-bld", mentors.gqeba.id, 1, "M1_OCC", "Concrete works (skills programme)", 6, "Eastern Cape", "Ingquza Hill", "2026-05-18"],
    ["pr-polokwane", "Electrician (Trade)", "TVET N4-N6", "LEARNER", "t-qcto-elec", mentors.mokoena.id, 2, "M2_APP", "Electrician", 14, "Limpopo", "Polokwane", "2026-05-04"],
    ["pr-mthatha", "Electrician (Trade)", "TVET N4-N6", "LEARNER", "t-qcto-elec", mentors.mokoena.id, 2, "M2_TVET", "Electrician", 12, "Eastern Cape", "King Sabata Dalindyebo", "2026-07-06"],
    ["pr-brt", "Civil Engineering", "Degree (NQF 7-8)", "CANDIDATE", "t-ecsa-cet", mentors.mahlangu.id, 4, "M4_360", "Transport Engineering", 12, "Gauteng", "Johannesburg Metro", "2026-04-01"],
    ["pr-ethekwini", "Building / Bricklaying", "NQF 2-4 (Occupational / Trade)", "LEARNER", "t-cidb-bld", mentors.nkosi.id, 2, "M2_APP", "Bricklaying and Plastering", 10, "KwaZulu-Natal", "eThekwini Metro", "2025-10-13"],
    ["pr-ethekwini", "Construction Management", "Diploma (NQF 6)", "STUDENT", "t-tut-civ", mentors.vanwyk.id, 3, "M3_WIL", "Building Science (WIL)", 10, "KwaZulu-Natal", "eThekwini Metro", "2025-10-13"],
  ] as const;
  const counts = [3, 2, 2, 1, 2, 2, 2, 2, 2, 1, 2, 1];
  let n = 0;
  profiles.forEach((pr, idx) => {
    for (let k = 0; k < counts[idx]!; k++) {
      n++;
      const female = rnd() < 0.42;
      const first = female ? pick(FIRST_F) : pick(FIRST_M);
      const surname = pick(SURNAMES);
      const completed = pr[0] === "pr-ethekwini" || (pr[7] === "M1_OCC" && pr[0] === "pr-giyani");
      generated.push({
        id: `u-l-${String(n).padStart(3, "0")}`, first, surname, gender: female ? "Female" : "Male",
        equity: pick(["Black: African", "Black: African", "Black: African", "Black: African", "Black: Coloured", "Black: Indian/Asian", "White"]),
        type: pr[3], discipline: pr[1], level: pr[2], qualification: pr[3] === "STUDENT" ? "National Diploma (in progress)" : pr[3] === "CANDIDATE" ? "BEng Tech / BSc Eng" : "NQF 2-4 occupational learning",
        province: pr[10], municipality: pr[11], urbanRural: rnd() < 0.45 ? "Rural" : "Urban", templateId: pr[4], mentorId: pr[5], project: pr[0], method: pr[6], category: pr[7], trade: pr[8], months: pr[9], start: pr[12],
        institutionId: pr[3] === "STUDENT" ? "p-tut" : undefined, institutionName: pr[3] === "STUDENT" ? "Tshwane University of Technology" : pr[6] === 2 ? pick(["Tshwane South TVET College", "Capricorn TVET College", "King Hintsa TVET College", "Private training centre"]) : undefined,
        publicTvet: pr[6] === 2 ? rnd() < 0.75 : false, employed: pr[7] === "M1_OCC" && k === 0, employmentStatus: pr[7] === "M1_OCC" && k === 0 ? "Employed" : "Unemployed",
        phone: `+2772${String(1000000 + n).slice(-7)}`, yy: pick([96, 98, 0, 1, 2, 3, 4, 5]), entries: completed ? 10 + Math.floor(rnd() * 6) : 4 + Math.floor(rnd() * 10),
        consent: { "p-cbe-bnl": rnd() < 0.7 ? "GIVEN" : "DECLINED", "p-contractors": rnd() < 0.8 ? "GIVEN" : "DECLINED", ...(pr[3] === "STUDENT" ? { "p-tut": rnd() < 0.85 ? "GIVEN" : "DECLINED" } : {}), ...(pr[4] === "t-ecsa-cet" ? { "p-ecsa": "GIVEN" } : {}) },
        placementStatus: completed ? "COMPLETED" : "ACTIVE",
      });
    }
  });
  // A self-registered learner who is not yet placed (shows vacancy matching + pending eligibility)
  const all = [...featured, ...generated];

  let lnum = 0;
  const learners: { l: L; id: string }[] = [];
  for (const l of all) {
    lnum++;
    const id = fakeSaId(l.yy, 1 + (lnum % 12), 1 + (lnum % 27), l.gender === "Male", lnum);
    const created = new Date(d(l.start).getTime() - (5 + (lnum % 20)) * DAY);
    const u = await prisma.user.create({
      data: {
        id: l.id, role: "LEARNER", name: `${l.first} ${l.surname[0]}.`, firstName: l.first, surname: l.surname, initials: l.first[0], title: l.gender === "Female" ? "Ms" : "Mr",
        email: l.email ?? null, phone: l.phone ?? null, learnerType: l.type, learnerNumber: `LMS-2026-${String(lnum).padStart(5, "0")}`, discipline: l.discipline, level: l.level, qualification: l.qualification,
        province: l.province, municipality: l.municipality, urbanRural: l.urbanRural, gender: l.gender, equity: l.equity, ageBand: "YOUTH", disabilityStatus: lnum % 17 === 0 ? "Hearing (even with a hearing aid)" : "None",
        homeLanguage: pick(["isiZulu", "xiTsonga", "sePedi [also known as Northern Sotho / Sesotho sa Lebowa]", "isiXhosa", "tshiVenda", "English", "seTswana"]), nationality: "South Africa", citizenResidenceStatus: "South Africa",
        employmentStatus: l.employmentStatus ?? "Unemployed", idNumberHash: hashId(id), idNumberMasked: maskId(id), templateId: l.templateId, mentorId: l.mentorId, institutionId: l.institutionId ?? null, institutionName: l.institutionName ?? null,
        publicTvet: l.publicTvet ?? false, professionalBodyId: l.professionalBodyId ?? (l.templateId === "t-ecsa-cet" ? "p-ecsa" : null), registeredVia: lnum % 4 === 0 ? "ASSISTED" : "SELF", eligibilityStatus: "VERIFIED",
        registrationMs: 95_000 + Math.floor(rnd() * 120_000), createdAt: created,
      },
    });
    learners.push({ l, id: u.id });
    await audit(prisma, { actorId: u.id, action: "LEARNER_REGISTERED", entityType: "User", entityId: u.id, detail: { learnerNumber: u.learnerNumber, via: u.registeredVia }, at: created });
  }

  // Unplaced, recently self-registered learner (no ID yet -> eligibility pending)
  await prisma.user.create({ data: { id: "u-l-new", role: "LEARNER", name: "Kamogelo P.", firstName: "Kamogelo", surname: "Phiri", email: "kamogelo@learner.demo", learnerType: "STUDENT", learnerNumber: `LMS-2026-${String(++lnum).padStart(5, "0")}`, discipline: "Civil Engineering", level: "Diploma (NQF 6)", province: "Gauteng", municipality: "Ekurhuleni Metro", gender: "Male", ageBand: "YOUTH", templateId: "t-tut-civ", institutionId: "p-tut", institutionName: "Tshwane University of Technology", registeredVia: "SELF", eligibilityStatus: "PENDING", registrationMs: 102_000, createdAt: daysAgo(2) } });

  // ---------- Placements (BUILD) ----------
  const supFor = (mentorId: string) => mentorId;
  for (const { l, id } of learners) {
    const start = d(l.start);
    const status = l.placementStatus ?? "ACTIVE";
    const end = status === "COMPLETED" ? new Date(start.getTime() + l.months * 30.4 * DAY) : null;
    const docs: Record<string, string> = {};
    for (const doc of A3_SUPPORTING_DOCS) docs[doc.key] = doc.key === "exitMedical" ? (status === "COMPLETED" ? "Yes" : "N/A") : doc.key === "summativeAssessment" ? (status === "COMPLETED" ? "Yes" : "No") : doc.key === "setaRegistered" && l.method >= 3 ? "N/A" : rnd() < 0.9 ? "Yes" : "No";
    const signedA4 = rnd() < 0.85 || l.id.startsWith("u-l-t") || l.id.startsWith("u-l-l");
    await prisma.placement.create({
      data: { learnerId: id, projectId: l.project, method: l.method, category: l.category, trade: l.trade, employed: l.employed ?? false, months: l.months, startDate: start, endDate: end, status, activeLearnerKey: activeLearnerKey(id, status), supervisorId: supFor(l.mentorId), supportingDocs: JSON.stringify(docs), a4SupervisorSignedAt: signedA4 ? new Date(start.getTime() + 2 * DAY) : null, a4LearnerSignedAt: signedA4 ? new Date(start.getTime() + 2 * DAY) : null },
    });
  }

  // ---------- Logbook entries, evidence, sign-offs ----------
  const ACTIVITIES: Record<string, Record<string, string[]>> = {
    "t-sacqsp": {
      Q1: ["Measured brickwork quantities for Block B from revised drawings", "Took off reinforcement schedules for ground beams", "Measured roof coverings and rainwater goods"],
      Q2: ["Updated the elemental cost plan after the ablution redesign", "Prepared a cash-flow forecast for the client meeting"],
      Q3: ["Drafted the bill of quantities section for finishes (rev 3)", "Compiled variation order VO-07 documentation"],
      Q4: ["Assisted with subcontractor tender adjudication for steel windows"],
      Q5: ["Prepared payment certificate 6 and reconciled materials on site", "Reviewed contractor claim for delay and flagged a 4% variance"],
      Q6: ["Attended site meeting and recorded minutes on cost implications"],
    },
    "t-tut-civ": {
      W1: ["Set out pipeline centre-line and chainage pegs with the survey team", "Levelled invert points between CH 2+400 and 2+900"],
      W2: ["Witnessed compaction tests on bedding material (MOD AASHTO)", "Logged concrete cube samples for the thrust blocks"],
      W3: ["Supervised pipe laying and joint welding inspection", "Checked trench support and shoring before entry"],
      W4: ["Updated as-built drawings for the pressure-reducing station"],
      W5: ["Completed daily toolbox talk on excavations and confined spaces"],
      W6: ["Compiled weekly progress report and photo log for the client"],
    },
    "t-ecsa-cet": {
      O1: ["Investigated settlement cracks at the depot slab and proposed tests"], O2: ["Designed stormwater attenuation pond for the depot"], O3: ["Checked pipe hydraulics with Hazen-Williams for the bulk main"],
      O4: ["Planned the night-shift tie-in programme"], O5: ["Presented design review to the client's engineer"], O6: ["Assessed traffic and community impacts of road closure"],
      O7: ["Checked works against the OHS Act Construction Regulations 2014"], O8: ["Declared conflict of interest on supplier evaluation"], O9: ["Recommended rejection of non-conforming pipe batch"],
      O10: ["Took responsibility for the temporary works design check"], O11: ["Completed SAICE CPD course on pipeline design"],
    },
    "t-cidb-bld": {
      SR: ["Site induction and preparation brief with supervisor", "Arrived early and prepared work area before shift"],
      S1: ["Selected PPE and set up mortar mixing station safely", "Stored cement and bricks on pallets away from trench"],
      S2: ["Interpreted classroom elevation and identified window openings", "Calculated bricks and mortar needed for gable wall"],
      S3: ["Set out building lines with builder's lines and profiles", "Laid first course and checked diagonals"],
      S4: ["Built 230 mm wall to window sill height, checked plumb and level", "Built corner leads and checked gauge rod", "Constructed brick-on-edge sill under supervision"],
      S5: ["Applied raked joints to face brick panel and cleaned brickwork", "Cleaned work area and sorted waste for recycling"],
    },
    "t-qcto-elec": {
      E1: ["Installed conduit and wiring for classroom lighting circuit", "Terminated cables at the distribution board"],
      E2: ["Assisted with motor control panel installation for pump station"],
      E3: ["Traced earth leakage fault on circuit 4 and replaced damaged cable"],
      E4: ["Performed insulation resistance and earth continuity tests"],
      E5: ["Completed lock-out tag-out procedure before working on the DB"],
    },
  };
  const COMMENTS_OK = ["Good work - verified on site.", "Accurate and well recorded. Approved.", "Well done, keep the photo log going.", "Verified against the site diary.", "Good catch on the variance."];
  const COMMENTS_REV = ["Please add the drawing reference and a photo of the completed work.", "Hours look high for this task - please split across two days.", "Add which section of the wall you built and the tolerance achieved."];
  const COMMENTS_REJ = ["This task was not performed on this contract. Please remove."];

  let evidenceCount = 0;
  for (const { l, id } of learners) {
    const tpl = templates.find((t) => t.id === l.templateId)!;
    const outcomes = JSON.parse(tpl.outcomes) as { code: string }[];
    const start = d(l.start);
    const endBound = l.placementStatus === "COMPLETED" ? new Date(start.getTime() + l.months * 30 * DAY) : NOW;
    const span = Math.max(14, (endBound.getTime() - start.getTime()) / DAY - 2);
    for (let i = 0; i < l.entries; i++) {
      const frac = (i + 0.5) / l.entries;
      const date = new Date(start.getTime() + Math.floor(frac * span) * DAY);
      if (date > NOW) continue;
      const age = (NOW.getTime() - date.getTime()) / DAY;
      const oc = outcomes[(i + Math.floor(rnd() * 2)) % outcomes.length]!.code;
      const acts = ACTIVITIES[l.templateId]?.[oc] ?? ["Site work under supervision"];
      const activity = pick(acts);
      const hrs = l.method >= 3 ? pick([6, 7.5, 8, 8, 16, 24, 32]) : pick([8, 8, 16, 24, 32, 40]);
      let status = "APPROVED";
      if (age < 6) status = rnd() < 0.75 ? "PENDING" : "APPROVED";
      else if (age < 20 && rnd() < 0.2) status = "REVISION";
      else if (rnd() < 0.03) status = "REJECTED";
      if (l.id === "u-l-thando" && i >= l.entries - 3) status = "PENDING";
      if (l.id === "u-l-thando" && i === l.entries - 5) status = "REVISION";
      if (l.id === "u-l-sipho" && i >= l.entries - 2) status = "PENDING";
      if (l.id === "u-l-lerato" && i >= l.entries - 2) status = "PENDING";
      const submittedAt = new Date(date.getTime() + 10 * 3600000);
      const entry = await prisma.logbookEntry.create({
        data: { learnerId: id, mentorId: l.mentorId, templateId: l.templateId, projectId: l.project, date, activity, outcomeCode: oc, hours: hrs, notes: status === "REVISION" ? "Submitted from site; photo to follow." : pick(["", "Worked with the site team.", "Checked by foreman before sign-off.", "Logged from site on 3G."]), status, submittedAt, capturedOffline: rnd() < 0.15 },
      });
      // Evidence on roughly half the entries (featured learners: more)
      const featuredL = ["u-l-thando", "u-l-lerato", "u-l-sipho", "u-l-ayanda"].includes(l.id);
      const hashes: string[] = [];
      if (rnd() < (featuredL ? 0.75 : 0.35)) {
        evidenceCount++;
        const isPdf = l.templateId === "t-sacqsp" && rnd() < 0.5;
        const name = `seed-${evidenceCount}.${isPdf ? "pdf" : "svg"}`;
        const buf = isPdf
          ? await pdfDoc(`BoQ extract - ${oc}`, [activity, `Project: ${projects.find((p) => p.id === l.project)!.name}`, `Date: ${date.toISOString().slice(0, 10)}`, "Prepared by candidate, checked by mentor."])
          : Buffer.from(svgPhoto(activity.slice(0, 44), projects.find((p) => p.id === l.project)!.name, 20 + (evidenceCount * 37) % 200));
        const f = writeUpload(name, buf);
        hashes.push(f.sha256);
        await prisma.evidence.create({ data: { entryId: entry.id, fileName: isPdf ? `BoQ_${oc}_rev${1 + (evidenceCount % 4)}.pdf` : `site_photo_${date.toISOString().slice(0, 10)}.svg`, storedName: f.storedName, mimeType: isPdf ? "application/pdf" : "image/svg+xml", size: f.size, sha256: f.sha256, uploadedAt: submittedAt } });
      }
      await audit(prisma, { actorId: id, action: "ENTRY_SUBMITTED", entityType: "LogbookEntry", entityId: entry.id, detail: { hours: hrs, outcome: oc }, at: submittedAt });
      if (status !== "PENDING") {
        const signedAt = new Date(submittedAt.getTime() + (1 + Math.floor(rnd() * 4)) * DAY);
        const comment = status === "APPROVED" ? pick(COMMENTS_OK) : status === "REVISION" ? pick(COMMENTS_REV) : pick(COMMENTS_REJ);
        const dg = signOffDigest({ entryId: entry.id, learnerId: id, date, activity, outcomeCode: oc, hours: hrs, notes: entry.notes, evidenceHashes: hashes, mentorId: l.mentorId, decision: status, comment, signedAt });
        const so = await prisma.signOff.create({ data: { entryId: entry.id, mentorId: l.mentorId, decision: status, comment, digest: dg.digest, verifyCode: dg.verifyCode, createdAt: signedAt } });
        await audit(prisma, { actorId: l.mentorId, action: status === "APPROVED" ? "ENTRY_SIGNED_OFF" : status === "REVISION" ? "ENTRY_REVISION_REQUESTED" : "ENTRY_REJECTED", entityType: "SignOff", entityId: so.id, detail: { entryId: entry.id, verifyCode: dg.verifyCode, digest: dg.digest }, at: signedAt });
      } else {
        await prisma.notification.create({ data: { userId: l.mentorId, message: `${l.first} ${l.surname[0]}. submitted ${hrs} h for sign-off: ${activity.slice(0, 60)}`, link: `/mentor/entries/${entry.id}`, createdAt: submittedAt } });
      }
    }
  }

  // ---------- Site logbook evaluations (official cidb rubric) for building learners ----------
  for (const { l, id } of learners.filter((x) => x.l.templateId === "t-cidb-bld")) {
    const secs = l.id === "u-l-sipho" ? SITE_LOGBOOK_BUILDING : SITE_LOGBOOK_BUILDING.slice(0, 2 + Math.floor(rnd() * 3));
    let k = 0;
    for (const s of secs) {
      k++;
      const date = new Date(d(l.start).getTime() + k * 21 * DAY);
      if (date > NOW) break;
      const ratings = s.items.map((item) => ({ item, rating: Math.min(4, Math.max(1, Math.round(2 + k * 0.25 + rnd() * 1.6))), frequency: pick(["Daily", "Weekly"]), comment: rnd() < 0.3 ? pick(["Improving steadily", "Needs more practice on tolerance", "Consistent quality", "Ask for help sooner"]) : "" }));
      const avg = ratings.reduce((a, r) => a + r.rating, 0) / ratings.length;
      const digest = createHash("sha256").update(JSON.stringify({ id, s: s.code, date, ratings })).digest("hex");
      const ev = await prisma.siteEvaluation.create({ data: { learnerId: id, supervisorId: l.mentorId, sectionCode: s.code, date, ratings: JSON.stringify(ratings), summary: avg >= 3 ? "Learner is progressing well in this section." : "Learner needs more supervised practice in this section.", average: Math.round(avg * 100) / 100, digest, learnerAcknowledgedAt: rnd() < 0.8 ? new Date(date.getTime() + DAY) : null } });
      await audit(prisma, { actorId: l.mentorId, action: "SITE_EVALUATION_SIGNED", entityType: "SiteEvaluation", entityId: ev.id, detail: { section: s.code, average: ev.average }, at: date });
    }
  }

  // ---------- Consents + initial BNL sync (INT-1) ----------
  let receipt = 100;
  for (const { l, id } of learners) {
    for (const [partnerId, status] of Object.entries(l.consent)) {
      const givenAt = new Date(d(l.start).getTime() - 3 * DAY);
      const c = await prisma.consent.create({ data: { userId: id, partnerId, scope: partners.find((p) => p.id === partnerId)!.sharedData, status, receiptNo: `CR-${String(++receipt).padStart(4, "0")}`, givenAt: status === "GIVEN" ? givenAt : null } });
      await audit(prisma, { actorId: id, action: status === "GIVEN" ? "CONSENT_GIVEN" : "CONSENT_DECLINED", entityType: "Consent", entityId: c.id, detail: { receipt: c.receiptNo, partner: partnerId }, at: givenAt });
    }
  }
  // Learner who withdrew SACQSP consent (shows INT-2 history)
  const wd = learners.find((x) => x.l.id === "u-l-002");
  if (wd) {
    const c = await prisma.consent.create({ data: { userId: wd.id, partnerId: "p-ceta", scope: partners.find((p) => p.id === "p-ceta")!.sharedData, status: "WITHDRAWN", receiptNo: `CR-${String(++receipt).padStart(4, "0")}`, givenAt: daysAgo(60), withdrawnAt: daysAgo(12) } });
    await audit(prisma, { actorId: wd.id, action: "CONSENT_WITHDRAWN", entityType: "Consent", entityId: c.id, detail: { receipt: c.receiptNo, partner: "p-ceta" }, at: daysAgo(12) });
  }
  await prisma.consent.create({ data: { userId: "u-l-new", partnerId: "p-contractors", scope: partners.find((p) => p.id === "p-contractors")!.sharedData, status: "GIVEN", receiptNo: `CR-${String(++receipt).padStart(4, "0")}`, givenAt: daysAgo(2) } });

  const { buildBnlPayload } = await import("../src/lib/bnl");
  let synced = 0;
  for (const { id } of learners) {
    const payload = await buildBnlPayload(id);
    if (!payload) continue;
    const res = await bnlUpsert(payload, bnlApiKey());
    const ev = await prisma.integrationEvent.create({ data: { userId: id, system: "CBE_BNL", operation: "UPSERT_LEARNER", status: res.status < 300 ? "ACCEPTED" : "FAILED", reference: String(res.body.reference ?? ""), httpStatus: res.status, request: JSON.stringify(payload), response: JSON.stringify(res.body), createdAt: daysAgo(1 + (synced % 9)) } });
    await audit(prisma, { actorId: id, action: "DATA_SHARED", entityType: "IntegrationEvent", entityId: ev.id, detail: { system: "CBE BNL", reference: res.body.reference }, at: daysAgo(1 + (synced % 9)) });
    synced++;
  }

  // ---------- Compliance reports (Forms A2 / A3 / A5) ----------
  const rep = (projectId: string, form: string, at: Date, by = contractorUser.id) =>
    prisma.complianceReport.create({ data: { projectId, form, periodEnd: at, sha256: createHash("sha256").update(projectId + form + at.toISOString()).digest("hex"), submittedById: by, createdAt: at } });
  await rep("pr-giyani", "A2", d("2026-02-24"));
  await rep("pr-giyani", "A3", d("2026-06-01"));
  await rep("pr-giyani", "A3", d("2026-09-01"));
  await rep("pr-tshwane", "A2", d("2026-02-05"));
  await rep("pr-tshwane", "A3", d("2026-05-08"));
  await rep("pr-tshwane", "A3", d("2026-08-07"));
  await rep("pr-ethekwini", "A2", d("2025-10-10"));
  await rep("pr-ethekwini", "A3", d("2026-01-12"));
  await rep("pr-ethekwini", "A3", d("2026-04-10"));
  await rep("pr-ethekwini", "A5", d("2026-08-28"));
  await rep("pr-mtentu", "A2", d("2026-04-15"), "u-admin");
  await rep("pr-mtentu", "A3", d("2026-09-18"), "u-admin");
  await rep("pr-polokwane", "A2", d("2026-05-29"), "u-contractor2");
  await rep("pr-polokwane", "A3", d("2026-08-20"), "u-contractor2");
  await rep("pr-brt", "A2", d("2026-03-25"), "u-admin");
  await rep("pr-brt", "A3", d("2026-07-01"), "u-admin");
  await rep("pr-brt", "A3", d("2026-10-01"), "u-admin");
  // pr-mthatha: Form A2 never submitted (late) -> shows a compliance failure

  // ---------- Vacancies (JOB-1/2) ----------
  const vac = [
    { title: "Candidate Quantity Surveyor (12-month BUILD placement)", discipline: "Quantity Surveying", level: "Candidate (post-graduate)", province: "Limpopo", municipality: "Polokwane", projectId: "pr-polokwane", contractorId: "c-lebowa", createdById: "u-contractor2", stipend: "R22 000 pm (Method 4 notional)", targetDisciplines: "Quantity Surveying", targetLevels: "Candidate (post-graduate),Degree (NQF 7-8)", targetProvinces: "Limpopo,Gauteng", targetLearnerTypes: "CANDIDATE", description: "Measurement, payment certificates and final account for the Seshego reticulation contract. Mentored by a PrQS." },
    { title: "WIL Student - Civil Engineering (P2)", discipline: "Civil Engineering", level: "Diploma (NQF 6)", province: "Gauteng", municipality: "City of Tshwane Metro", projectId: "pr-tshwane", contractorId: "c-ubuntu", createdById: contractorUser.id, stipend: "R9 000 pm stipend", targetDisciplines: "Civil Engineering", targetLevels: "Diploma (NQF 6)", targetProvinces: "Gauteng", targetLearnerTypes: "STUDENT", description: "Six-month P2 placement on the bulk water pipeline: setting out, testing and supervision." },
    { title: "Bricklaying Apprentices x4 (Method 2)", discipline: "Building / Bricklaying", level: "NQF 2-4 (Occupational / Trade)", province: "Limpopo", municipality: "Greater Giyani", projectId: "pr-giyani", contractorId: "c-ubuntu", createdById: contractorUser.id, stipend: "R7 000 pm stipend + PPE", targetDisciplines: "Building / Bricklaying", targetLevels: "NQF 2-4 (Occupational / Trade),TVET N4-N6", targetProvinces: "Limpopo", targetLearnerTypes: "LEARNER", description: "Public TVET graduates preferred (60% rule). Local learners from Greater Giyani encouraged." },
    { title: "Electrical Apprentice - Hospital Retrofit", discipline: "Electrician (Trade)", level: "TVET N4-N6", province: "Eastern Cape", municipality: "King Sabata Dalindyebo", projectId: "pr-mthatha", contractorId: "c-lebowa", createdById: "u-contractor2", stipend: "R7 000 pm", targetDisciplines: "Electrician (Trade)", targetLevels: "TVET N4-N6", targetProvinces: "Eastern Cape", targetLearnerTypes: "LEARNER", description: "Trade 671101 apprenticeship; N2-N3 with maths and science." },
    { title: "Candidate Engineering Technologist - Drainage", discipline: "Civil Engineering", level: "Degree (NQF 7-8)", province: "Eastern Cape", municipality: "Ingquza Hill", projectId: "pr-mtentu", contractorId: "c-masakhane", createdById: "u-admin", stipend: "R25 000 pm (Method 4, 480 credits)", targetDisciplines: "Civil Engineering", targetLevels: "Degree (NQF 7-8),Candidate (post-graduate)", targetProvinces: "", targetLearnerTypes: "CANDIDATE", description: "ECSA candidacy with an in-house Pr Eng mentor. Accommodation assistance in Lusikisiki." },
    { title: "Construction Management WIL Student", discipline: "Construction Management", level: "Diploma (NQF 6)", province: "Gauteng", municipality: "Johannesburg Metro", projectId: "pr-brt", contractorId: "c-tdp", createdById: "u-admin", stipend: "R9 000 pm", targetDisciplines: "Construction Management,Civil Engineering", targetLevels: "Diploma (NQF 6)", targetProvinces: "Gauteng", targetLearnerTypes: "STUDENT", description: "Site supervision support on the Rea Vaya depot." },
    { title: "Plumbing Learner - Pipeline Connections", discipline: "Plumbing", level: "NQF 2-4 (Occupational / Trade)", province: "Gauteng", municipality: "City of Tshwane Metro", projectId: "pr-tshwane", contractorId: "c-ubuntu", createdById: contractorUser.id, stipend: "R5 000 pm", targetDisciplines: "Plumbing", targetLevels: "", targetProvinces: "Gauteng", targetLearnerTypes: "LEARNER", description: "Skills programme towards Plumber occupational certificate." },
  ];
  const vacIds: string[] = [];
  for (const v of vac) {
    const created = await prisma.vacancy.create({ data: { ...v, closingDate: new Date(NOW.getTime() + (10 + vacIds.length * 4) * DAY), createdAt: daysAgo(3 + vacIds.length * 2) } });
    vacIds.push(created.id);
  }
  await prisma.interest.create({ data: { vacancyId: vacIds[0]!, learnerId: "u-l-thando", message: "I am a SACQSP candidate with 8 months on a GB contract.", createdAt: daysAgo(1) } });
  await prisma.interest.create({ data: { vacancyId: vacIds[1]!, learnerId: "u-l-new", message: "Available from January for P2.", createdAt: daysAgo(1) } });
  for (const g of generated.filter((x) => x.type === "STUDENT" && x.province === "Gauteng").slice(0, 2)) await prisma.interest.create({ data: { vacancyId: vacIds[1]!, learnerId: g.id, message: "" } });

  await prisma.notification.create({ data: { userId: "u-l-thando", message: "Your entry needs changes: Pieter van Wyk asked for more detail.", link: "/logbook", createdAt: daysAgo(3) } });
  await prisma.notification.create({ data: { userId: contractorUser.id, message: "Form A3 for Tshwane Bulk Water Pipeline is overdue (PG 1a: max 3 months).", link: "/contractor/projects/pr-tshwane", createdAt: daysAgo(1) } });

  await prisma.user.updateMany({ data: { demoPersona: true } });
  await audit(prisma, { actorId: admin.id, action: "SEED_COMPLETED", entityType: "System", entityId: "seed", detail: { learners: learners.length + 1, note: "Anonymised sample data only" } });

  const [users, entries, signOffs, evidence, consents, events, audits, vacancies, placements, evals] = await Promise.all([
    prisma.user.count(), prisma.logbookEntry.count(), prisma.signOff.count(), prisma.evidence.count(), prisma.consent.count(), prisma.integrationEvent.count(), prisma.auditLog.count(), prisma.vacancy.count(), prisma.placement.count(), prisma.siteEvaluation.count(),
  ]);
  console.log(JSON.stringify({ users, learners: learners.length + 1, projects: projects.length, placements, entries, signOffs, evidence, siteEvaluations: evals, consents, bnlEvents: events, vacancies, auditLogs: audits, partnerTut: partnerTut.id }, null, 2));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
