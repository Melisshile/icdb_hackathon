import assert from "node:assert/strict";
import test from "node:test";
import { auditHash, checkAuditChain, GENESIS } from "./audit";
import { bnlApiKey, bnlKeyMatches, PUBLIC_BNL_KEY } from "./bnl-mock";
import { computeCsdg } from "./csdg";
import { duplicateForCaller, learnerListScope, registrationMentorId, vacancyListScope } from "./guards";
import { formatLearnerNumber, isLearnerNumberConflict } from "./learner-number";
import { Prisma } from "@prisma/client";
import { dayWindow, fitsInDay, maxDailyHours, parseHours } from "./hours-input";
import { demoOtpDecision, otpIpCap, otpIssueCap, OTP_MAX_ISSUES } from "./demo-otp";
import { classify } from "../../prisma/seed/classify";
import { sampleSummary, SAMPLE_CONTRACTOR_IDS, verifyContractor } from "./cidb-verify";
import { assertProductionEnv } from "./env";
import { deliveryError, deliveryFailureMessage, emailDeliveryReady, mailerFromModule, OtpDeliveryError, resolveSmtpAccount, sendOtp } from "./messaging/send-otp";
import { matchVacancy } from "./matching";
import { activeLearnerKey } from "./placement";
import { checkSaId, ageBandFor } from "./said";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertNoDuplicateEnvKeys } from "./env-file.mjs";
import { refuseDemoWipe } from "../../prisma/seed/guard";
import { demoGateMatches, demoGateStrong, demoState, DEMO_SESSION_SECRET, isDemoEnabled, revealOtpCode, sessionCookieSecure, sessionSecret } from "./session-token";
import { signOffDigest } from "./signoff";
import { allowRate, resetRateLimit, sameOrigin } from "./rate-limit";
import { clearRegisterCache, findContractorByCrs, gradeLabel, listContractors, toSummary, type CidbContractor } from "./integrations/cidb-register";
import { activityCodeOf, NDIP_CIVIL_SUPPORTING_EVIDENCE, NDIP_CIVIL_WORK_ACTIVITIES, SACQSP_AREAS } from "./official-logbooks";
import { progressFrom } from "./progress";
import { logbookTemplates } from "../../prisma/seed/reference";
import { placementBlock } from "./logbook-access";
import { copyFor } from "../i18n/messages";
import { crossBorderConsentRequired } from "./residency";
import { correctPerson } from "./correction";
import { erasePerson } from "./erasure";
import { evidenceSource, putObject, signedGetUrl } from "./object-storage";
import { prisma } from "./db";
import { drainOutbox } from "./outbox";
import { bnlDelete } from "./bnl-mock";

const now = new Date("2026-12-31T00:00:00.000Z");
const start = new Date("2020-01-01T00:00:00.000Z");

function placement(over: Partial<{ id: string; learnerId: string; method: number; category: string; employed: boolean; months: number }>) {
  return {
    id: "p",
    learnerId: "learner-a",
    method: 4,
    category: "M4_360",
    employed: false,
    months: 6,
    startDate: start,
    endDate: null,
    status: "ACTIVE",
    ...over,
  };
}

test("CSDG counts a person once per method and applies the employed cap", () => {
  const doubled = computeCsdg(
    { contractValue: 65_700_000, classOfWorks: "GB", durationMonths: 12, startDate: start },
    [placement({ learnerId: "learner-a" }), placement({ id: "p2", learnerId: "learner-a" })],
    now,
  );
  assert.equal(doubled.target, 328_500);
  assert.equal(doubled.beneficiaries, 1);
  assert.equal(doubled.byMethod[4].people, 1);

  const capped = computeCsdg(
    { contractValue: 2_000_000, classOfWorks: "GB", durationMonths: 12, startDate: start },
    [
      placement({ learnerId: "employed", method: 1, category: "M1_OCC", employed: true, months: 12 }),
      placement({ id: "u", learnerId: "unemployed", method: 2, category: "M2_TVET", employed: false, months: 0.01 }),
    ],
    now,
  );
  assert.equal(capped.target, 10_000);
  assert.equal(capped.employedCapOk, false);
  assert.ok(capped.employedCounted <= capped.target * 0.33 + 0.001);
  assert.ok(capped.achieved < capped.achievedEmployed + capped.target);
});

test("SA ID checksum, date and gender", () => {
  const ok = checkSaId("8001015009087", new Date("2026-06-01T00:00:00.000Z"));
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.gender, "Male");
    assert.equal(ok.citizen, "South Africa");
    assert.equal(ok.youth, false);
  }
  assert.equal(checkSaId("8001015009088").valid, false);
  assert.equal(checkSaId("800101500908").valid, false);
});

test("vacancy targeting requires every non-empty rule", () => {
  const open = matchVacancy({ targetDisciplines: "", targetLevels: "", targetProvinces: "", targetLearnerTypes: "" }, { discipline: null, level: null, province: null, learnerType: null });
  assert.equal(open.ok, true);
  const match = matchVacancy(
    { targetDisciplines: "Civil Engineering,Quantity Surveying", targetLevels: "", targetProvinces: "Limpopo", targetLearnerTypes: "CANDIDATE" },
    { discipline: "Quantity Surveying", level: "BTech", province: "Limpopo", learnerType: "CANDIDATE" },
  );
  assert.equal(match.ok, true);
  assert.ok(match.reasons.includes("Discipline: Quantity Surveying"));
  const miss = matchVacancy(
    { targetDisciplines: "Civil Engineering", targetLevels: "", targetProvinces: "", targetLearnerTypes: "" },
    { discipline: "Quantity Surveying", level: null, province: "Limpopo", learnerType: "CANDIDATE" },
  );
  assert.equal(miss.ok, false);
});

test("sign-off digest covers the verified entry and changes when hours change", () => {
  const input = {
    entryId: "e1",
    learnerId: "l1",
    date: new Date("2026-03-01T12:00:00.000Z"),
    activity: "Measured brickwork",
    outcomeCode: "Q1",
    hours: 4,
    notes: "",
    evidenceHashes: ["b", "a"],
    mentorId: "m1",
    decision: "APPROVED",
    comment: "Accepted",
    signedAt: new Date("2026-03-02T08:00:00.000Z"),
  };
  const first = signOffDigest(input);
  const second = signOffDigest({ ...input, evidenceHashes: ["a", "b"] });
  assert.equal(first.digest, second.digest);
  assert.match(first.verifyCode, /^SO-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  assert.notEqual(signOffDigest({ ...input, hours: 5 }).digest, first.digest);
});

test("audit hash chain detects a rewritten row", () => {
  const createdAt = new Date("2026-04-01T00:00:00.000Z");
  const first = { seq: 1, actorId: "a", action: "SIGN_IN", entityType: "User", entityId: "a", detail: "{}", createdAt, prevHash: GENESIS, hash: "" };
  const key = "audit-test-key";
  first.hash = auditHash(GENESIS, first, key);
  const second = { seq: 2, actorId: "a", action: "ENTRY_SUBMITTED", entityType: "LogbookEntry", entityId: "e", detail: "{}", createdAt, prevHash: first.hash, hash: "" };
  second.hash = auditHash(first.hash, second, key);
  assert.equal(checkAuditChain([first, second], key).ok, true);
  const tampered = { ...second, detail: "{\"hours\":99}", hash: second.hash };
  assert.equal(checkAuditChain([first, tampered], key).ok, false);
  assert.equal(checkAuditChain([first, second], "other-key").ok, false);
});

test("logbook list scope ignores learner ids outside the allow-list", () => {
  assert.deepEqual(learnerListScope(["a", "b"], "b"), { learnerId: "b" });
  assert.equal(learnerListScope(["a", "b"], "c"), "none");
  assert.deepEqual(learnerListScope(["a"], null), { learnerId: { in: ["a"] } });
  assert.deepEqual(learnerListScope("ALL", "c"), { learnerId: "c" });
  assert.equal(duplicateForCaller("a", "a"), "own");
  assert.equal(duplicateForCaller("a", "b"), "foreign");
});

test("hours and one active training method", () => {
  assert.equal(parseHours(0.4), null);
  assert.equal(parseHours(0.5), 0.5);
  assert.equal(parseHours(8.2), 8);
  assert.equal(parseHours(168.1), null);
  assert.equal(activeLearnerKey("learner-a", "ACTIVE"), "learner-a");
  assert.equal(activeLearnerKey("learner-a", "COMPLETED"), null);
});

test("vacancy lists and mentor assignment stay inside role", () => {
  assert.equal(vacancyListScope("MENTOR"), "none");
  assert.equal(vacancyListScope("PARTNER"), "none");
  assert.equal(vacancyListScope("ADMIN"), "all");
  assert.equal(vacancyListScope("CONTRACTOR"), "own");
  assert.equal(registrationMentorId({ assisted: false, actorRole: null, actorId: null, requestedMentorId: "m1", requestedIsMentor: true }), null);
  assert.equal(registrationMentorId({ assisted: true, actorRole: "MENTOR", actorId: "m1", requestedMentorId: "other", requestedIsMentor: false }), "m1");
  assert.equal(registrationMentorId({ assisted: true, actorRole: "CONTRACTOR", actorId: "c1", requestedMentorId: "learner", requestedIsMentor: false }), "invalid");
  assert.equal(registrationMentorId({ assisted: true, actorRole: "ADMIN", actorId: "a1", requestedMentorId: "m1", requestedIsMentor: true }), "m1");
});

test("learner numbers retry only when that unique key collides", () => {
  assert.equal(formatLearnerNumber(2026, 12), "LMS-2026-00012");
  const conflict = new Prisma.PrismaClientKnownRequestError("Unique constraint", { code: "P2002", clientVersion: "test", meta: { target: ["learnerNumber"] } });
  const email = new Prisma.PrismaClientKnownRequestError("Unique constraint", { code: "P2002", clientVersion: "test", meta: { target: ["email"] } });
  assert.equal(isLearnerNumberConflict(conflict), true);
  assert.equal(isLearnerNumberConflict(email), false);
});

test("demo door, OTP preview, and hosted cookies stay separate", () => {
  const saved = {
    DEMO_ENABLED: process.env.DEMO_ENABLED,
    DEMO_MODE: process.env.DEMO_MODE,
    OTP_SHOW_CODE: process.env.OTP_SHOW_CODE,
    SMS_PROVIDER: process.env.SMS_PROVIDER,
    EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
    VERCEL: process.env.VERCEL,
    DEMO_GATE: process.env.DEMO_GATE,
    OTP_WEBHOOK_URL: process.env.OTP_WEBHOOK_URL,
    OTP_DEMO_ALLOWLIST: process.env.OTP_DEMO_ALLOWLIST,
  };
  const restore = () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  process.env.DEMO_MODE = "true";
  process.env.DEMO_ENABLED = "true";
  delete process.env.VERCEL;
  delete process.env.SMS_PROVIDER;
  delete process.env.EMAIL_PROVIDER;
  delete process.env.OTP_SHOW_CODE;
  delete process.env.OTP_WEBHOOK_URL;
  delete process.env.DEMO_GATE;
  assert.equal(isDemoEnabled(), true);
  assert.equal(revealOtpCode(), true);
  process.env.SMS_PROVIDER = "twilio";
  assert.equal(revealOtpCode(), false);
  delete process.env.SMS_PROVIDER;
  process.env.OTP_SHOW_CODE = "false";
  assert.equal(revealOtpCode(), false);
  process.env.DEMO_ENABLED = "false";
  assert.equal(isDemoEnabled(), false);
  delete process.env.COOKIE_SECURE;
  process.env.VERCEL = "1";
  process.env.DEMO_MODE = "true";
  delete process.env.DEMO_GATE;
  process.env.DEMO_ENABLED = "true";
  assert.equal(isDemoEnabled(), false);
  assert.equal(revealOtpCode(), false);
  assert.equal(sessionCookieSecure(), true);
  // Allowlisted sample contacts no longer bypass this check; lib/demo-otp.ts decides them behind the /demo gate.
  process.env.OTP_DEMO_ALLOWLIST = "*.demo";
  assert.equal(revealOtpCode(), false);
  restore();
});

test("duplicate env keys and demo wipe guard", () => {
  const dir = mkdtempSync(join(tmpdir(), "cidb-env-"));
  const path = join(dir, ".env");
  writeFileSync(path, "DATABASE_URL=\"file:./dev.db\"\nDATABASE_URL=\"postgres://example\"\n");
  assert.throws(() => assertNoDuplicateEnvKeys(path), /DATABASE_URL/);
  assert.match(refuseDemoWipe({ databaseUrl: "postgres://db", realUsers: 0, reset: undefined, force: undefined }) ?? "", /SEED_RESET/);
  assert.match(refuseDemoWipe({ databaseUrl: "file:./dev.db", realUsers: 2, reset: undefined, force: undefined }) ?? "", /real registration/);
  assert.equal(refuseDemoWipe({ databaseUrl: "file:./dev.db", realUsers: 2, reset: undefined, force: "yes" }), null);
  assert.equal(refuseDemoWipe({ databaseUrl: "postgres://db", realUsers: 0, reset: "yes", force: undefined }), null);
});

test("BNL api key compare and production session secret", () => {
  assert.equal(bnlKeyMatches("demo-bnl-key", "demo-bnl-key"), true);
  assert.equal(bnlKeyMatches("nope", "demo-bnl-key"), false);
  assert.equal(bnlKeyMatches(null, "demo-bnl-key"), false);
  assert.equal(PUBLIC_BNL_KEY, "demo-bnl-key");
  const vercel = process.env.VERCEL;
  const key = process.env.BNL_API_KEY;
  process.env.VERCEL = "1";
  process.env.BNL_API_KEY = PUBLIC_BNL_KEY;
  assert.equal(bnlApiKey(), "");
  assert.equal(bnlKeyMatches(PUBLIC_BNL_KEY), false);
  process.env.BNL_API_KEY = "a-private-summit-key";
  assert.equal(bnlKeyMatches(PUBLIC_BNL_KEY), false);
  assert.equal(bnlKeyMatches("a-private-summit-key"), true);
  if (vercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = vercel;
  if (key === undefined) delete process.env.BNL_API_KEY;
  else process.env.BNL_API_KEY = key;
  const demo = process.env.DEMO_MODE;
  const secret = process.env.SESSION_SECRET;
  process.env.DEMO_MODE = "false";
  process.env.SESSION_SECRET = DEMO_SESSION_SECRET;
  assert.throws(() => sessionSecret(), /SESSION_SECRET/);
  process.env.SESSION_SECRET = "a-real-production-secret";
  assert.equal(sessionSecret(), "a-real-production-secret");
  if (demo === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = demo;
  if (secret === undefined) delete process.env.SESSION_SECRET;
  else process.env.SESSION_SECRET = secret;
});

test("age band follows the ID age and does not invent a gender choice", () => {
  assert.equal(ageBandFor(17), "MINOR");
  assert.equal(ageBandFor(22), "YOUTH");
  assert.equal(ageBandFor(40), "ADULT");
});

test("logbook hours stay on the learner's own placement", () => {
  assert.equal(placementBlock(null, []), null);
  assert.equal(placementBlock("pr-1", ["pr-1"]), null);
  assert.ok(placementBlock("pr-2", ["pr-1"]));
});

test("the sixth code request from one network is refused", () => {
  resetRateLimit();
  for (let i = 0; i < 5; i++) assert.equal(allowRate("otp:test", 5, 60_000, 1_000), true);
  assert.equal(allowRate("otp:test", 5, 60_000, 1_000), false);
  assert.equal(allowRate("otp:test", 5, 60_000, 70_000), true);
});

test("a cross-site form post is rejected", () => {
  assert.equal(sameOrigin(null, "icdbhackathon.vercel.app"), true);
  assert.equal(sameOrigin("https://icdbhackathon.vercel.app", "icdbhackathon.vercel.app"), true);
  assert.equal(sameOrigin("https://evil.example", "icdbhackathon.vercel.app"), false);
});

test("registration, logbook and consent have isiZulu and Afrikaans", () => {
  assert.notEqual(copyFor("zu").passport, copyFor("en").passport);
  assert.notEqual(copyFor("af").newEntry, copyFor("en").newEntry);
  assert.notEqual(copyFor("zu").consentTitle, copyFor("en").consentTitle);
  assert.notEqual(copyFor("zu").crossBorder, copyFor("en").crossBorder);
  assert.notEqual(copyFor("af").crossBorder, copyFor("en").crossBorder);
});

test("a failed BNL push stays queued and the next try sends it", async () => {
  const learnerNumber = "LMS-2026-00991";
  const payload = {
    schema: "cidb-lms.bnl.learner.v1",
    learnerNumber,
    consentReceipt: "CR-test",
    category: "learner",
    discipline: null,
    professionalBody: null,
    qualificationLevel: null,
    province: null,
    logbook: { templateCode: null, verifiedHours: 1, verifiedEntries: 1, lastVerifiedOn: null },
    signOffDigests: [],
    sentAt: new Date().toISOString(),
  };
  const row = await prisma.outboxMessage.create({
    data: { system: "CBE_BNL", operation: "UPSERT_LEARNER", payload: JSON.stringify({ method: "POST", learnerNumber, payload }), status: "PENDING", nextAttemptAt: new Date(0) },
  });
  try {
    process.env.BNL_FAIL_NEXT = "1";
    const first = await drainOutbox(10, row.id);
    const waiting = await prisma.outboxMessage.findUnique({ where: { id: row.id } });
    assert.equal(first.sent, 0);
    assert.equal(waiting?.status, "PENDING");
    assert.equal(waiting?.lastStatus, 500);
    await prisma.outboxMessage.update({ where: { id: row.id }, data: { nextAttemptAt: new Date(0) } });
    const second = await drainOutbox(10, row.id);
    const done = await prisma.outboxMessage.findUnique({ where: { id: row.id } });
    assert.equal(second.sent, 1);
    assert.equal(done?.status, "SENT");
  } finally {
    delete process.env.BNL_FAIL_NEXT;
    await bnlDelete(learnerNumber, null, { trusted: true });
    await prisma.outboxMessage.delete({ where: { id: row.id } }).catch(() => undefined);
  }
});

test("a record outside South Africa needs the person's consent", () => {
  const region = process.env.DATA_REGION;
  delete process.env.DATA_REGION;
  assert.equal(crossBorderConsentRequired(), true);
  process.env.DATA_REGION = "af-south-1";
  assert.equal(crossBorderConsentRequired(), false);
  if (region === undefined) delete process.env.DATA_REGION;
  else process.env.DATA_REGION = region;
});

test("a configured bucket keeps the file out of the database and the link expires in 60 seconds", async () => {
  const saved = {
    bucket: process.env.STORAGE_BUCKET,
    region: process.env.STORAGE_REGION,
    endpoint: process.env.STORAGE_ENDPOINT,
    key: process.env.STORAGE_ACCESS_KEY_ID,
    secret: process.env.STORAGE_SECRET_ACCESS_KEY,
  };
  process.env.STORAGE_BUCKET = "evidence";
  process.env.STORAGE_REGION = "af-south-1";
  process.env.STORAGE_ENDPOINT = "https://storage.example";
  process.env.STORAGE_ACCESS_KEY_ID = "AKIATEST";
  process.env.STORAGE_SECRET_ACCESS_KEY = "secret";
  try {
    const url = signedGetUrl("object/file.txt", 60, new Date("2026-11-29T07:00:00.000Z"));
    assert.match(url, /X-Amz-Expires=60/);
    assert.match(url, /X-Amz-Signature=[0-9a-f]{64}/);
    assert.equal(url.includes("storage.example"), true);
    assert.equal(evidenceSource({ bytes: null, storedName: "object/file.txt" }), "object");
    assert.equal(evidenceSource({ bytes: Buffer.from("a"), storedName: "object/file.txt" }), "bytes");
    let method = "";
    await putObject("object/file.txt", Buffer.from("hello"), "text/plain", async (_input, init) => {
      method = init?.method ?? "";
      return new Response(null, { status: 200 });
    });
    assert.equal(method, "PUT");
    await assert.rejects(
      () => putObject("object/file.txt", Buffer.from("hello"), "text/plain", async () => new Response("no", { status: 500 })),
      (err: unknown) => err instanceof Error && err.message === "storage_rejected" && !err.message.includes("storage.example"),
    );
  } finally {
    for (const [name, value] of Object.entries({ STORAGE_BUCKET: saved.bucket, STORAGE_REGION: saved.region, STORAGE_ENDPOINT: saved.endpoint, STORAGE_ACCESS_KEY_ID: saved.key, STORAGE_SECRET_ACCESS_KEY: saved.secret })) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test("a correction is saved and erasure removes the identity", async () => {
  const email = `erase-${Date.now()}@learner.demo`;
  const user = await prisma.user.create({
    data: { role: "LEARNER", name: "Erase Test", firstName: "Erase", surname: "Test", email, province: "Gauteng", demoPersona: true },
  });
  const corrected = await correctPerson(user.id, { firstName: "Fixed", surname: "Person", province: "Limpopo", municipality: "Polokwane", gender: "Female" });
  assert.deepEqual([...corrected.changed].sort(), ["firstName", "gender", "municipality", "province", "surname"]);
  const named = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(named?.name, "Fixed P.");
  assert.equal(named?.province, "Limpopo");
  await erasePerson(user.id);
  const gone = await prisma.user.findUnique({ where: { id: user.id } });
  assert.equal(gone?.name, "Erased learner");
  assert.equal(gone?.email, null);
  assert.equal(gone?.firstName, null);
  assert.equal(gone?.idNumberHash, null);
  assert.ok(gone?.erasedAt);
});

test("official logbooks from the 29 Nov cidb pack are transcribed in full", () => {
  assert.equal(NDIP_CIVIL_WORK_ACTIVITIES.length, 143);
  assert.equal(NDIP_CIVIL_SUPPORTING_EVIDENCE.length, 15);
  assert.equal(new Set(NDIP_CIVIL_WORK_ACTIVITIES.map((a) => a.code)).size, 143);
  assert.equal(SACQSP_AREAS.reduce((sum, a) => sum + a.benchmarkPct, 0), 100);
  assert.equal(activityCodeOf("WA041 Carry out concrete work - thrust blocks"), "WA041");
  assert.equal(activityCodeOf("WA0128 Maintain site records"), "WA0128");
  assert.equal(activityCodeOf("SE0108 Applying safe work practices"), "SE0108");
  assert.equal(activityCodeOf("4.4 Took off quantities"), "4.4");
  assert.equal(activityCodeOf("Measured brickwork"), null);
});

test("N Diploma progress counts distinct verified activity codes against the official minimum", () => {
  const tpl = logbookTemplates().find((t) => t.id === "t-ndip-civ")!;
  const day = new Date("2026-11-20");
  const entry = (activity: string, outcomeCode: string, status = "APPROVED") => ({ status, hours: 8, outcomeCode, date: day, submittedAt: day, evidence: [], activity });
  const entries = [
    ...Array.from({ length: 9 }, (_, i) => entry(`${NDIP_CIVIL_WORK_ACTIVITIES[i]!.code} work`, "WA")),
    entry(`${NDIP_CIVIL_WORK_ACTIVITIES[0]!.code} repeat`, "WA"),
    entry(`${NDIP_CIVIL_WORK_ACTIVITIES[20]!.code} pending`, "WA", "PENDING"),
  ];
  const p = progressFrom({ template: tpl, entries, placements: [] }, new Date("2026-11-29"));
  const wa = p.coverage.find((c) => c.code === "WA")!;
  assert.equal(wa.activitiesDone, 9);
  assert.equal(wa.activitiesRequired, 10);
  assert.ok(p.activitiesShort.some((a) => a.code === "WA" && a.done === 9));
  assert.ok(!("activities" in wa));
});

const SAMPLE_CIDB: CidbContractor = {
  id: "5100999a-b990-40b2-b6e6-0009f29659fb", tradingAs: "LAND BREEZE TRADING 648 CC", crsNumber: "237312", statusText: "Active", provinceText: "Free State",
  email: "x@test.invalid", phone: "0000000000", contactPersonName: "Someone", contactPersonEmailAddress: "y@test.invalid",
  bankingDetails: { bankName: "FNB", bankAccountNumber: "123", bankAccountName: "LB", branchCode: "230534" },
  address1: { line1: "NO 1 UNIT 3", city: "BLOEMFONTEIN", province: "Free State", postalCode: "9301" },
  isPotentiallyEmerging: true, currentContractorGradingDesignation: "PE 1GB, 6CE", annualTurnOver: 5,
  grades: [{ classOfWorkId: "a", classOfWorksDescription: "GB", approvedGrade: "1", statusText: "Active" }, { classOfWorkId: "b", classOfWorksDescription: "CE", approvedGrade: "6", statusText: "Active" }],
};
const LIVE_ENV = { CIDB_REGISTER_API_URL: "https://register.test", CIDB_REGISTER_RETRIES: "1", CIDB_REGISTER_TIMEOUT_MS: "1000" } as unknown as NodeJS.ProcessEnv;
const page = (items: CidbContractor[]) => new Response(JSON.stringify({ items, totalCount: items.length, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }), { status: 200, headers: { "content-type": "application/json" } });

test("cidb register summary drops banking, contact and street details", () => {
  const s = toSummary(SAMPLE_CIDB);
  const text = JSON.stringify(s);
  for (const leak of ["bank", "230534", "test.invalid", "0000000000", "UNIT 3", "9301", "Someone", "annualTurnOver"]) assert.ok(!text.includes(leak), leak);
  assert.equal(s.highestGrade, 6);
  assert.equal(gradeLabel(s), "6CE PE");
  assert.equal(s.city, "BLOEMFONTEIN");
});

test("cidb register lookup needs an exact CRS match, retries a 5xx and falls back to the sample", async () => {
  clearRegisterCache();
  let calls = 0;
  const flaky = (async () => (++calls === 1 ? new Response("", { status: 502 }) : page([{ ...SAMPLE_CIDB, crsNumber: "999999" }, SAMPLE_CIDB]))) as typeof fetch;
  const r = await findContractorByCrs("237312", flaky, LIVE_ENV);
  assert.equal(calls, 2);
  assert.equal(r.source, "live");
  assert.equal(r.data?.crsNumber, "237312");
  clearRegisterCache();
  const ignored = (async () => page([{ ...SAMPLE_CIDB, crsNumber: "111111" }])) as typeof fetch;
  assert.equal((await findContractorByCrs("237312", ignored, LIVE_ENV)).data, null);
  clearRegisterCache();
  const down = (async () => { throw new TypeError("fetch failed"); }) as typeof fetch;
  const off = await findContractorByCrs("237312", down, LIVE_ENV);
  assert.equal(off.source, "mock");
  assert.ok(off.warning);
  await assert.rejects(() => findContractorByCrs("12ab", down, LIVE_ENV));
  const list = await listContractors({ pageNumber: 1, pageSize: 5 }, down, { CIDB_REGISTER_MODE: "mock" } as unknown as NodeJS.ProcessEnv);
  assert.equal(list.source, "mock");
  assert.equal(list.data.items.length, 5);
});

const E = (o: Record<string, string>) => o as unknown as NodeJS.ProcessEnv;

test("demo OTP codes: admin never, real accounts never, sample people only behind the gate", () => {
  const env = E({ OTP_DEMO_ALLOWLIST: "*.demo" });
  const learner = { role: "LEARNER", demoPersona: true };
  // Gate closed: no code, even for a sample learner.
  assert.deepEqual(demoOtpDecision({ contact: "thando@learner.demo", gateOpen: false, user: learner, env }), { show: false, demoContact: true, reason: "gate-closed" });
  // Gate open: sample learner and a brand-new sample registration get a code.
  assert.equal(demoOtpDecision({ contact: "thando@learner.demo", gateOpen: true, user: learner, env }).show, true);
  assert.equal(demoOtpDecision({ contact: "new.person@learner.demo", gateOpen: true, user: null, env }).show, true);
  // Admin sample account: never a code on screen, even with the gate open.
  const admin = demoOtpDecision({ contact: "admin@cidb.demo", gateOpen: true, user: { role: "ADMIN", demoPersona: true }, env });
  assert.deepEqual(admin, { show: false, demoContact: true, reason: "privileged" });
  // Extra privileged roles can be denied by env.
  const strict = E({ ...env, OTP_DEMO_DENY_ROLES: "ADMIN,PARTNER" });
  assert.equal(demoOtpDecision({ contact: "tut@partner.demo", gateOpen: true, user: { role: "PARTNER", demoPersona: true }, env: strict }).show, false);
  // A real account whose address happens to match the allowlist is treated as a normal account.
  assert.deepEqual(demoOtpDecision({ contact: "someone@company.demo", gateOpen: true, user: { role: "LEARNER", demoPersona: false }, env }), { show: false, demoContact: false, reason: "real-account" });
  // Not allowlisted: normal flow.
  assert.equal(demoOtpDecision({ contact: "person@gmail.com", gateOpen: true, user: null, env }).show, false);
  assert.equal(demoOtpDecision({ contact: "thando@learner.demo", gateOpen: true, user: learner, env: E({}) }).show, false);
});

test("OTP caps: shared sample logins get room, real accounts keep the strict limit", () => {
  assert.equal(otpIssueCap(false, E({ OTP_DEMO_MAX_ISSUES: "100" })), OTP_MAX_ISSUES);
  assert.equal(otpIssueCap(true, E({})), 30);
  assert.equal(otpIssueCap(true, E({ OTP_DEMO_MAX_ISSUES: "60" })), 60);
  assert.equal(otpIssueCap(true, E({ OTP_DEMO_MAX_ISSUES: "2" })), 30);
  assert.equal(otpIpCap(false), 5);
  assert.ok(otpIpCap(true) > otpIpCap(false));
});

test("demo passphrase: long enough on Vercel, constant-time match, friendly states", () => {
  const sample = "sample-room-phrase-for-tests";
  assert.equal(demoGateMatches(sample, sample), true);
  assert.equal(demoGateMatches(`  ${sample} `, sample), true);
  assert.equal(demoGateMatches("wrong", sample), false);
  assert.equal(demoGateMatches("", ""), false);
  assert.equal(demoGateStrong(E({ DEMO_GATE: "short1" })), false);
  assert.equal(demoGateStrong(E({ DEMO_GATE: sample })), true);
  assert.equal(demoGateStrong(E({ DEMO_GATE: "eightchr", DEMO_GATE_MIN_LENGTH: "8" })), true);
  assert.equal(demoGateStrong(E({ DEMO_GATE: "seven77", DEMO_GATE_MIN_LENGTH: "4" })), false);
  assert.equal(demoState(E({ VERCEL: "1" })), "not-ready");
  assert.equal(demoState(E({ VERCEL: "1", DEMO_GATE: "short1" })), "not-ready");
  assert.equal(demoState(E({ VERCEL: "1", DEMO_GATE: sample })), "open");
  assert.equal(demoState(E({ DEMO_ENABLED: "false" })), "off");
  assert.equal(demoState(E({})), "open");
});

test("daily hours cap: one day holds one long shift", () => {
  assert.equal(maxDailyHours(E({})), 14);
  assert.equal(maxDailyHours(E({ LOGBOOK_MAX_DAILY_HOURS: "12" })), 12);
  assert.equal(maxDailyHours(E({ LOGBOOK_MAX_DAILY_HOURS: "30" })), 14);
  assert.equal(maxDailyHours(E({ LOGBOOK_MAX_DAILY_HOURS: "4" })), 14);
  assert.equal(parseHours(14, 14), 14);
  assert.equal(parseHours(15, 14), null);
  assert.equal(parseHours(30, 14), null);
  assert.equal(parseHours(168, 24), null);
  assert.equal(parseHours(20, 24), 20);
  assert.equal(fitsInDay(8, 6, 14), true);
  assert.equal(fitsInDay(8, 6.5, 14), false);
  const w = dayWindow(new Date("2026-11-30T04:00:00.000Z"));
  assert.equal(w.gte.toISOString(), "2026-11-30T00:00:00.000Z");
  assert.equal(w.lt.toISOString(), "2026-12-01T00:00:00.000Z");
});

test("CRS check: sample contractors get a readable DEMO result, not an error", () => {
  assert.ok(SAMPLE_CONTRACTOR_IDS.has("c-ubuntu"));
  const s = sampleSummary({ id: "c-ubuntu", name: "Ubuntu Build", crsNumber: "CRS-0001", cidbGrade: "7GB PE", province: "Limpopo" });
  assert.equal(s.highestGrade, 7);
  assert.equal(s.potentiallyEmerging, true);
  assert.deepEqual(s.grades.map((g) => g.classOfWorks), ["GB"]);
  assert.match(s.status, /Sample/);
});

test("hosted reseed only replaces sample or erased people", () => {
  const base = { name: "X", learnerNumber: null, role: "LEARNER", demoPersona: false };
  assert.equal(classify({ ...base, id: "u-thando", email: null, phone: null }), "sample");
  assert.equal(classify({ ...base, id: "ck1", email: "new@learner.demo", phone: null }), "sample");
  assert.equal(classify({ ...base, id: "ck2", email: null, phone: "+27710000005" }), "sample");
  assert.equal(classify({ ...base, id: "ck3", email: null, phone: null, name: "Erased learner" }), "erased");
  assert.equal(classify({ ...base, id: "ck4", email: "real.person@gmail.com", phone: null }), "real");
  assert.equal(classify({ ...base, id: "ck5", email: null, phone: "+27831234567" }), "real");
  assert.equal(classify({ ...base, id: "ck6", email: "x@gmail.com", phone: null, demoPersona: true }), "sample");
});

test("email delivery uses SMTP fields or a SendGrid key, not the Twilio SMS credentials", () => {
  const keys = ["EMAIL_PROVIDER", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_USER", "EMAIL_PASS", "EMAIL_FROM", "SENDGRID_API_KEY"] as const;
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const restore = () => {
    for (const key of keys) {
      const value = saved[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  try {
    for (const key of keys) delete process.env[key];
    assert.equal(emailDeliveryReady(), false);
    process.env.SMTP_HOST = "smtp.example.com";
    process.env.SMTP_USER = "mailer@example.com";
    process.env.SMTP_PASS = "secret-value";
    assert.equal(emailDeliveryReady(), true);
    process.env.EMAIL_PROVIDER = "twilio";
    assert.equal(emailDeliveryReady(), true);
    delete process.env.EMAIL_PROVIDER;
    delete process.env.SMTP_HOST;
    process.env.SENDGRID_API_KEY = "SG.test";
    process.env.EMAIL_FROM = "codes@example.com";
    assert.equal(emailDeliveryReady(), true);
  } finally {
    restore();
  }
});

test("Gmail sends on port 465 and ignores spaces in an App Password", async () => {
  const keys = ["EMAIL_PROVIDER", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_USER", "EMAIL_PASS", "EMAIL_FROM", "SENDGRID_API_KEY"] as const;
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const restore = () => {
    for (const key of keys) {
      const value = saved[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  try {
    for (const key of keys) delete process.env[key];
    process.env.EMAIL_PROVIDER = "gmail";
    process.env.SMTP_USER = "Learner@Gmail.com";
    process.env.SMTP_PASS = "abcd efgh ijkl mnop";
    process.env.EMAIL_FROM = "someone-else@example.com";
    process.env.SMTP_PORT = "587";
    const account = resolveSmtpAccount();
    assert.ok(account);
    assert.equal(account?.gmail, true);
    assert.equal(account?.host, "smtp.gmail.com");
    assert.equal(account?.port, 465);
    assert.equal(account?.secure, true);
    assert.equal(account?.pass, "abcdefghijklmnop");
    assert.equal(account?.from, "cidb LMS <learner@gmail.com>");
    assert.equal(emailDeliveryReady(), true);

    process.env.SMTP_HOST = "smtp.example.com";
    process.env.EMAIL_PROVIDER = "";
    process.env.SMTP_USER = "learner@gmail.com";
    process.env.SMTP_PORT = "2525";
    const relay = resolveSmtpAccount();
    assert.equal(relay?.gmail, false);
    assert.equal(relay?.host, "smtp.example.com");
    assert.equal(relay?.port, 2525);
    assert.equal(relay?.secure, false);

    const auth = deliveryError({ code: "EAUTH", responseCode: 535 });
    assert.equal(auth.reason, "auth");
    assert.match(deliveryFailureMessage("email", "auth"), /App Password/);
    const slow = deliveryError({ code: "ETIMEDOUT", responseCode: undefined });
    assert.equal(slow.reason, "timeout");
    assert.equal(deliveryError({ responseCode: 534 }).reason, "auth");
    process.env.EMAIL_PROVIDER = "gmail";
    process.env.SMTP_HOST = "";
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    process.env.EMAIL_USER = "person@gmail.com";
    process.env.EMAIL_PASS = "wxyz abcd efgh ijkl";
    const fromVercel = resolveSmtpAccount();
    assert.equal(fromVercel?.gmail, true);
    assert.equal(fromVercel?.user, "person@gmail.com");
    assert.equal(fromVercel?.pass, "wxyzabcdefghijkl");
    assert.equal(fromVercel?.port, 465);
    process.env.EMAIL_PASS = "shortpwd";
    await assert.rejects(() => sendOtp({ to: "learner@gmail.com", kind: "email", code: "000000" }), (err) => err instanceof OtpDeliveryError && err.reason === "auth");
  } finally {
    restore();
  }
});

test("nodemailer import exposes createTransport", async () => {
  const mod = await import("nodemailer");
  const api = mailerFromModule(mod);
  assert.equal(typeof api.createTransport, "function");
  const wrapped = mailerFromModule({ default: { createTransport: api.createTransport } });
  assert.equal(typeof wrapped.createTransport, "function");
});

test("hosted boot requires a pepper and a cron secret that differ from the session secret", () => {
  const keys = ["VERCEL", "DEMO_MODE", "SESSION_SECRET", "BNL_API_KEY", "ID_HASH_PEPPER", "CRON_SECRET", "AUDIT_HMAC_KEY"] as const;
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const restore = () => {
    for (const key of keys) {
      const value = saved[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  try {
    process.env.VERCEL = "1";
    process.env.DEMO_MODE = "false";
    process.env.SESSION_SECRET = "session-secret-value-1";
    process.env.BNL_API_KEY = "private-bnl-key-value";
    delete process.env.ID_HASH_PEPPER;
    delete process.env.CRON_SECRET;
    delete process.env.AUDIT_HMAC_KEY;
    assert.throws(() => assertProductionEnv(), /ID_HASH_PEPPER/);
    process.env.ID_HASH_PEPPER = "pepper-value-sixteen";
    assert.throws(() => assertProductionEnv(), /CRON_SECRET/);
    process.env.CRON_SECRET = "pepper-value-sixteen";
    assert.throws(() => assertProductionEnv(), /different/);
    process.env.CRON_SECRET = "cron-secret-value-02";
    assert.doesNotThrow(() => assertProductionEnv());
  } finally {
    restore();
  }
});

test("a register outage is not stored as not on the register", async () => {
  const id = `c-down-${Date.now()}`;
  await prisma.contractor.create({
    data: { id, name: "Down Co", cidbGrade: "1GB", crsNumber: "5550001", orgSize: "SMALL", contactName: "A", contactDesignation: "B", contactEmail: "a@example.com", province: "Gauteng" },
  });
  const outcome = await verifyContractor(id, null, async () => ({ source: "mock", data: null, warning: "cidb register is unreachable." }));
  assert.equal(outcome.status, "ERROR");
  assert.match(outcome.message, /did not answer/);
  const saved = await prisma.contractor.findUnique({ where: { id } });
  assert.equal(saved?.registerStatus, "Register unavailable");
  await prisma.contractor.delete({ where: { id } });
});
