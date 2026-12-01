import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";

const nodeRequire = createRequire(import.meta.url);
const Module = nodeRequire("module") as { _resolveFilename: (request: string, ...rest: unknown[]) => string };
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request: string, ...rest: unknown[]) {
  if (request === "server-only") return nodeRequire.resolve("./server-only-stub.cjs");
  return resolveFilename.call(this, request, ...rest);
};
import { sniffMime } from "./upload-type";
import { publicContractor, publicProfile } from "./public-view";

function loadEnv() {
  if (!existsSync(".env")) return;
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (value) process.env[match[1]] = value;
  }
}

loadEnv();

test("upload sniff rejects SVG and ignores a claimed photo type", () => {
  assert.equal(sniffMime(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), null);
  assert.equal(sniffMime(Buffer.from("%PDF-1.4\n")), "application/pdf");
  assert.equal(sniffMime(Buffer.from("Site note for the logbook.")), "text/plain");
  assert.equal(sniffMime(Buffer.from([0xff, 0xd8, 0xff, 0x00])), "image/jpeg");
});

test("public views drop other people's contact details", () => {
  assert.deepEqual(publicContractor({ id: "c", name: "Ubuntu", cidbGrade: "7GB", province: "Limpopo", contactEmail: "a@b.c", contactName: "Sibu" } as never), {
    id: "c",
    name: "Ubuntu",
    cidbGrade: "7GB",
    province: "Limpopo",
  });
  const profile = publicProfile({
    id: "u",
    name: "Thando",
    email: "thando@learner.demo",
    phone: "+27710000001",
    role: "LEARNER",
    learnerType: "CANDIDATE",
    learnerNumber: "LMS-2026-00001",
    discipline: "Quantity Surveying",
    level: "Candidate (post-graduate)",
    qualification: null,
    province: "Limpopo",
    municipality: null,
    gender: null,
    ageBand: null,
    eligibilityStatus: "VERIFIED",
    title: null,
    firstName: "Thando",
    surname: "Ngcobo",
    employmentStatus: null,
    urbanRural: null,
    institutionName: null,
    registrationNumber: null,
    demoPersona: true,
    createdAt: new Date("2026-03-02T00:00:00.000Z"),
    mentor: { id: "m", name: "Pieter", title: "PrQS", email: "mentor@lms.demo", phone: "+27820000101" } as never,
    contractor: { id: "c", name: "Ubuntu", cidbGrade: "7GB", province: "Limpopo", contactEmail: "secret@ubuntu.demo" } as never,
    partner: null,
    template: { id: "t", code: "SACQSP", name: "SACQSP" },
    institution: null,
    professionalBody: null,
  });
  assert.equal(profile.email, "thando@learner.demo");
  assert.equal("email" in (profile.mentor ?? {}), false);
  assert.equal(profile.contractor?.name, "Ubuntu");
  assert.equal("contactEmail" in (profile.contractor ?? {}), false);
});

test("auth, profile, vacancy and sign-out routes", async () => {
  const providerKeys = ["OTP_WEBHOOK_URL", "OTP_WEBHOOK_SECRET", "SMS_PROVIDER", "EMAIL_PROVIDER", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_PHONE_NUMBER", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "EMAIL_USER", "EMAIL_PASS", "EMAIL_FROM", "OTP_DEMO_ALLOWLIST"] as const;
  const saved: Record<string, string | undefined> = {
    VERCEL: process.env.VERCEL,
    DEMO_GATE: process.env.DEMO_GATE,
    DEMO_ENABLED: process.env.DEMO_ENABLED,
    DEMO_MODE: process.env.DEMO_MODE,
  };
  for (const key of providerKeys) saved[key] = process.env[key];
  const restore = () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    globalThis.fetch = originalFetch;
  };
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    calls.push(String(input));
    return new Response("no", { status: 502 });
  }) as typeof fetch;
  for (const key of providerKeys) delete process.env[key];
  const { GET: health } = await import("../app/api/health/route");
  const { GET: me } = await import("../app/api/me/route");
  const { GET: vacancies } = await import("../app/api/vacancies/route");
  const { POST: otp } = await import("../app/api/auth/otp/route");
  const { POST: demoLogin } = await import("../app/api/auth/demo-login/route");
  const { POST: logout } = await import("../app/api/auth/logout/route");
  const { createSessionToken, SESSION_COOKIE } = await import("./session-token");
  const { prisma } = await import("./db");

  const healthRes = await health();
  const healthBody = (await healthRes.json()) as Record<string, unknown>;
  assert.equal(healthRes.status, 200);
  assert.equal("users" in healthBody, false);

  const anon = await me(new Request("http://localhost/api/me"));
  assert.equal(anon.status, 401);
  const anonJobs = await vacancies(new Request("http://localhost/api/vacancies"));
  assert.equal(anonJobs.status, 401);
  // Prisma loads .env on the first query and fills keys we cleared. Clear them again and drop codes from earlier runs.
  for (const key of providerKeys) delete process.env[key];
  await prisma.otpChallenge.deleteMany({ where: { contact: { in: ["thando@learner.demo", "+27830000099"] } } });

  delete process.env.VERCEL;
  process.env.DEMO_MODE = "true";
  const localOtp = await otp(new Request("http://localhost/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact: "thando@learner.demo" }) }));
  const localBody = (await localOtp.json()) as { demoCode?: string };
  assert.equal(localOtp.status, 200);
  assert.match(localBody.demoCode ?? "", /^\d{6}$/);
  assert.equal(calls.length, 0);

  process.env.VERCEL = "1";
  delete process.env.DEMO_GATE;
  const hostedOtp = await otp(new Request("http://localhost/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact: "thando@learner.demo" }) }));
  const hostedBody = (await hostedOtp.json()) as { demoCode?: string; error?: string };
  assert.equal(hostedOtp.status, 503);
  assert.equal(hostedBody.demoCode, undefined);

  const phone = "+27830000099";
  const { prisma: db } = await import("./db");
  const before = await db.otpChallenge.count({ where: { contact: phone } });
  process.env.OTP_WEBHOOK_URL = "http://127.0.0.1:9/otp";
  const failed = await otp(new Request("http://localhost/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact: phone }) }));
  assert.equal(failed.status, 503);
  assert.equal(await db.otpChallenge.count({ where: { contact: phone } }), before);
  delete process.env.OTP_WEBHOOK_URL;
  calls.length = 0;

  // Hosted sample codes (fix 2): only behind the /demo passphrase, never for admin or real accounts, no "exists" signal.
  process.env.OTP_DEMO_ALLOWLIST = "*.demo";
  process.env.DEMO_GATE = "route-test-room-phrase"; // test-only value, not the real passphrase
  const { demoGateToken, DEMO_GATE_COOKIE } = await import("./session-token");
  const gateCookie = `${DEMO_GATE_COOKIE}=${demoGateToken()}`;
  const sampleLearner = await prisma.user.upsert({ where: { email: "route-sample@learner.demo" }, create: { name: "Route Sample", email: "route-sample@learner.demo", role: "LEARNER", demoPersona: true }, update: { demoPersona: true, role: "LEARNER" } });
  await prisma.user.upsert({ where: { email: "route-admin@cidb.demo" }, create: { name: "Route Admin", email: "route-admin@cidb.demo", role: "ADMIN", demoPersona: true }, update: { demoPersona: true, role: "ADMIN" } });
  await prisma.user.upsert({ where: { email: "route-real@company.demo" }, create: { name: "Route Real", email: "route-real@company.demo", role: "LEARNER", demoPersona: false }, update: { demoPersona: false } });
  const testContacts = ["route-sample@learner.demo", "route-admin@cidb.demo", "route-real@company.demo", "route-new@learner.demo"];
  await prisma.otpChallenge.deleteMany({ where: { contact: { in: testContacts } } });
  let ip = 10;
  const ask = (contact: string, cookieHeader?: string) =>
    otp(new Request("http://localhost/api/auth/otp", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${ip++}`, ...(cookieHeader ? { cookie: cookieHeader } : {}) }, body: JSON.stringify({ contact }) }));

  const noGate = await ask("route-sample@learner.demo");
  const noGateBody = (await noGate.json()) as Record<string, unknown>;
  assert.equal(noGate.status, 403);
  assert.equal(noGateBody.demoCode, undefined);

  const allowed = await ask("route-sample@learner.demo", gateCookie);
  const allowedBody = (await allowed.json()) as Record<string, unknown>;
  assert.equal(allowed.status, 200);
  assert.match(String(allowedBody.demoCode ?? ""), /^\d{6}$/);
  assert.equal("exists" in allowedBody, false);

  const fresh = await ask("route-new@learner.demo", gateCookie);
  const freshBody = (await fresh.json()) as Record<string, unknown>;
  assert.equal(fresh.status, 200);
  assert.equal("exists" in freshBody, false);

  const adminTry = await ask("route-admin@cidb.demo", gateCookie);
  const adminBody = (await adminTry.json()) as Record<string, unknown>;
  assert.equal(adminTry.status, 403);
  assert.equal(adminBody.demoCode, undefined);

  const realTry = await ask("route-real@company.demo", gateCookie);
  const realBody = (await realTry.json()) as Record<string, unknown>;
  assert.equal(realBody.demoCode, undefined);
  assert.notEqual(realTry.status, 200);
  assert.equal(calls.length, 0);

  // Shared sample login: more than the strict 5 codes per 10 minutes still works behind the gate.
  for (let i = 0; i < 6; i++) assert.equal((await ask("route-sample@learner.demo", gateCookie)).status, 200);
  await prisma.otpChallenge.deleteMany({ where: { contact: { in: testContacts } } });
  await prisma.user.deleteMany({ where: { email: { in: ["route-sample@learner.demo", "route-admin@cidb.demo", "route-real@company.demo", "route-new@learner.demo"] } } });
  void sampleLearner;
  delete process.env.OTP_DEMO_ALLOWLIST;
  delete process.env.DEMO_GATE;

  const hostedDemo = await demoLogin(new Request("http://localhost/api/auth/demo-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: "u-admin" }) }));
  assert.equal(hostedDemo.status, 403);

  delete process.env.VERCEL;
  const learner = await prisma.user.upsert({
    where: { email: "route-test@learner.demo" },
    create: { name: "Route Test", email: "route-test@learner.demo", role: "LEARNER", demoPersona: true },
    update: { role: "LEARNER", sessionEpoch: 0 },
  });
  const token = createSessionToken(learner.id, learner.sessionEpoch);
  const cookie = `${SESSION_COOKIE}=${token}`;
  const profileRes = await me(new Request("http://localhost/api/me", { headers: { cookie } }));
  const profile = (await profileRes.json()) as { user: { email: string | null; mentor: Record<string, unknown> | null; idNumberHash?: string } };
  assert.equal(profileRes.status, 200);
  assert.equal(profile.user.email, learner.email);
  assert.equal(profile.user.idNumberHash, undefined);
  assert.equal(profile.user.mentor?.email, undefined);

  const jobsRes = await vacancies(new Request("http://localhost/api/vacancies", { headers: { cookie } }));
  const jobs = (await jobsRes.json()) as { vacancies: Array<{ contractor: Record<string, unknown> }> };
  assert.equal(jobsRes.status, 200);
  for (const job of jobs.vacancies) assert.equal(job.contractor.contactEmail, undefined);

  const signedOut = await logout(new Request("http://localhost/api/auth/logout", { method: "POST", headers: { cookie } }));
  assert.equal(signedOut.status, 200);
  const again = await me(new Request("http://localhost/api/me", { headers: { cookie } }));
  assert.equal(again.status, 401);
  await prisma.user.update({ where: { id: learner.id }, data: { sessionEpoch: learner.sessionEpoch } });
  restore();
});
