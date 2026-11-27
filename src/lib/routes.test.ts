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
  const saved = { VERCEL: process.env.VERCEL, DEMO_GATE: process.env.DEMO_GATE, DEMO_ENABLED: process.env.DEMO_ENABLED, DEMO_MODE: process.env.DEMO_MODE };
  const restore = () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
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

  delete process.env.VERCEL;
  process.env.DEMO_MODE = "true";
  const localOtp = await otp(new Request("http://localhost/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact: "thando@learner.demo" }) }));
  const localBody = (await localOtp.json()) as { demoCode?: string };
  assert.equal(localOtp.status, 200);
  assert.match(localBody.demoCode ?? "", /^\d{6}$/);

  process.env.VERCEL = "1";
  delete process.env.DEMO_GATE;
  const hostedOtp = await otp(new Request("http://localhost/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ contact: "thando@learner.demo" }) }));
  const hostedBody = (await hostedOtp.json()) as { demoCode?: string; error?: string };
  assert.equal(hostedOtp.status, 503);
  assert.equal(hostedBody.demoCode, undefined);

  const hostedDemo = await demoLogin(new Request("http://localhost/api/auth/demo-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: "u-admin" }) }));
  assert.equal(hostedDemo.status, 403);

  delete process.env.VERCEL;
  const learner = await prisma.user.findUniqueOrThrow({ where: { id: "u-l-thando" } });
  const token = createSessionToken(learner.id, learner.sessionEpoch);
  const cookie = `${SESSION_COOKIE}=${token}`;
  const profileRes = await me(new Request("http://localhost/api/me", { headers: { cookie } }));
  const profile = (await profileRes.json()) as { user: { email: string; mentor: Record<string, unknown> | null; idNumberHash?: string } };
  assert.equal(profileRes.status, 200);
  assert.equal(profile.user.email, "thando@learner.demo");
  assert.equal(profile.user.idNumberHash, undefined);
  assert.equal(profile.user.mentor?.email, undefined);

  const jobsRes = await vacancies(new Request("http://localhost/api/vacancies", { headers: { cookie } }));
  const jobs = (await jobsRes.json()) as { vacancies: Array<{ contractor: Record<string, unknown> }> };
  assert.equal(jobsRes.status, 200);
  assert.ok(jobs.vacancies.length > 0);
  assert.equal(jobs.vacancies[0]?.contractor.contactEmail, undefined);
  assert.equal(typeof jobs.vacancies[0]?.contractor.name, "string");

  const signedOut = await logout(new Request("http://localhost/api/auth/logout", { method: "POST", headers: { cookie } }));
  assert.equal(signedOut.status, 200);
  const again = await me(new Request("http://localhost/api/me", { headers: { cookie } }));
  assert.equal(again.status, 401);
  await prisma.user.update({ where: { id: learner.id }, data: { sessionEpoch: learner.sessionEpoch } });
  restore();
});
