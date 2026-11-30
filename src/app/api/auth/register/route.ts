import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, createSessionToken, getSessionUser, handle, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { readJson, str } from "@/lib/http";
import { consumeOtp, normaliseContact } from "@/lib/otp";
import { DISCIPLINES, LEARNER_TYPES, LEVELS, PROVINCES } from "@/lib/constants";
import { audit } from "@/lib/audit";
import { setConsent } from "@/lib/consent";
import { withLearnerNumber } from "@/lib/learner-number";
import { registrationMentorId } from "@/lib/guards";
import { ageBandFor, checkSaId, hashId, maskId } from "@/lib/said";
import { crossBorderConsentRequired } from "@/lib/residency";
import { notify } from "@/lib/notify";
import { defaultMentorId, findMentorByContact } from "@/lib/mentor-link";

type Body = {
  contact?: string; code?: string; learnerType?: string; firstName?: string; surname?: string; discipline?: string; level?: string; province?: string;
  municipality?: string; institutionId?: string; gender?: string; idNumber?: string; consents?: Record<string, boolean>; startedAt?: number; mentorId?: string; mentorContact?: string; guardianConsent?: boolean; crossBorderConsent?: boolean;
};

function templateFor(type: string, discipline: string, level?: string): string | null {
  if (discipline === "Quantity Surveying" && type === "CANDIDATE") return "t-sacqsp";
  // National N Diploma: Civil Engineering work experience (official logbook shared by cidb, 29 Nov 2026)
  if (discipline === "Civil Engineering" && type !== "CANDIDATE" && level === "TVET N4-N6") return "t-ndip-civ";
  if (discipline === "Civil Engineering" && type === "CANDIDATE") return "t-ecsa-cet";
  if (type === "STUDENT") return "t-tut-civ";
  if (discipline === "Electrician (Trade)" || discipline === "Electrical Engineering") return "t-qcto-elec";
  if (["Building / Bricklaying", "Plumbing"].includes(discipline)) return "t-cidb-bld";
  return type === "CANDIDATE" ? "t-ecsa-cet" : "t-cidb-bld";
}

/**
 * REG-1..REG-4 (+ REG-5 eligibility check on sample data, REG-6 assisted registration).
 * Collects only what the LMS needs (POPIA s10). SA ID is optional, never stored in clear.
 */
export const POST = handle(async (req: Request) => {
  const b = await readJson<Body>(req);
  const actor = await getSessionUser();
  const assisted = !!actor && ["MENTOR", "CONTRACTOR", "ADMIN"].includes(actor.role);
  const c = normaliseContact(str(b.contact, "Phone or email"));
  if (!assisted) await consumeOtp(c.value, str(b.code, "Code"));

  const learnerType = str(b.learnerType, "Learner type");
  if (!(LEARNER_TYPES as readonly string[]).includes(learnerType)) throw new ApiError(422, "Choose learner, student or candidate.");
  const firstName = str(b.firstName, "First name", { max: 60 });
  const surname = str(b.surname, "Surname", { max: 60 });
  const discipline = str(b.discipline, "Discipline");
  const level = str(b.level, "Level");
  const province = str(b.province, "Province");
  if (!(DISCIPLINES as readonly string[]).includes(discipline)) throw new ApiError(422, "Choose a discipline from the list.");
  if (!(LEVELS as readonly string[]).includes(level)) throw new ApiError(422, "Choose a level from the list.");
  if (!(PROVINCES as readonly string[]).includes(province)) throw new ApiError(422, "Choose a province from the list.");
  if (crossBorderConsentRequired() && b.crossBorderConsent !== true) throw new ApiError(422, "Confirm that this record may be stored in the United States until the database is hosted in South Africa.");

  const exists = await prisma.user.findFirst({ where: c.kind === "email" ? { email: c.value } : { phone: c.value } });
  if (exists) throw new ApiError(409, "This phone or email is already registered. Please sign in.");

  let eligibility = "PENDING";
  let idNumberHash: string | null = null;
  let idNumberMasked: string | null = null;
  const gender = b.gender && ["Female", "Male"].includes(b.gender) ? b.gender : null;
  let ageBand = "DECLINED";
  const idRaw = (b.idNumber ?? "").replace(/\s/g, "");
  if (idRaw) {
    const chk = checkSaId(idRaw);
    if (!chk.valid) throw new ApiError(422, chk.reason);
    if (chk.age < 16 || chk.age > 65) throw new ApiError(422, "A learner must be 16 to 65 years old.");
    if (chk.age < 18 && b.guardianConsent !== true) throw new ApiError(422, "A person under 18 needs a parent or guardian to confirm this registration.");
    idNumberHash = hashId(idRaw);
    if (await prisma.user.findUnique({ where: { idNumberHash } })) throw new ApiError(409, "A learner with this ID number is already registered (a person is counted once).");
    idNumberMasked = maskId(idRaw);
    eligibility = "VERIFIED";
    ageBand = ageBandFor(chk.age);
  }

  const institutionId = b.institutionId && (await prisma.partner.findUnique({ where: { id: b.institutionId } })) ? b.institutionId : null;
  const templateId = templateFor(learnerType, discipline, level);
  const requestedMentorId = b.mentorId || null;
  const requestedMentor = requestedMentorId ? await prisma.user.findUnique({ where: { id: requestedMentorId }, select: { role: true } }) : null;
  const mentorId = registrationMentorId({
    assisted,
    actorRole: actor?.role ?? null,
    actorId: actor?.id ?? null,
    requestedMentorId,
    requestedIsMentor: requestedMentor?.role === "MENTOR",
  });
  if (mentorId === "invalid") throw new ApiError(422, "Choose a mentor account.");
  // Self-registration: link the mentor the learner named (by phone or email), else the optional default mentor.
  let linkedMentorId: string | null = mentorId;
  let mentorVia: string | null = mentorId ? "assisted" : null;
  if (!assisted && !linkedMentorId) {
    const named = await findMentorByContact(b.mentorContact);
    if (named) { linkedMentorId = named.id; mentorVia = "named"; }
    else { linkedMentorId = await defaultMentorId(); mentorVia = linkedMentorId ? "default" : null; }
  }
  const user = await withLearnerNumber((learnerNumber) => prisma.user.create({
    data: {
      role: "LEARNER",
      name: `${firstName} ${surname.charAt(0).toUpperCase()}.`,
      firstName,
      surname,
      initials: firstName.charAt(0).toUpperCase(),
      email: c.kind === "email" ? c.value : null,
      phone: c.kind === "phone" ? c.value : null,
      learnerType,
      learnerNumber,
      discipline,
      level,
      province,
      municipality: b.municipality?.slice(0, 80) || null,
      gender,
      ageBand,
      institutionId,
      templateId,
      mentorId: linkedMentorId,
      professionalBodyId: learnerType === "CANDIDATE" ? (discipline === "Quantity Surveying" ? "p-sacqsp" : discipline === "Construction Management" ? "p-sacpcmp" : "p-ecsa") : null,
      registeredVia: assisted ? "ASSISTED" : "SELF",
      eligibilityStatus: eligibility,
      idNumberHash,
      idNumberMasked,
      registrationMs: b.startedAt ? Math.min(3_600_000, Math.max(0, Date.now() - Number(b.startedAt))) : null,
    },
  }));
  await audit(prisma, { actorId: assisted ? actor!.id : user.id, action: "LEARNER_REGISTERED", entityType: "User", entityId: user.id, detail: { learnerNumber: user.learnerNumber, via: user.registeredVia, eligibility } });
  if (crossBorderConsentRequired()) {
    await audit(prisma, { actorId: assisted ? actor!.id : user.id, action: "CROSS_BORDER_CONSENT", entityType: "User", entityId: user.id, detail: { basis: "POPIA s72(1)(b)", region: "US" } });
  }

  // REG-4: give or decline each named partner
  const partners = await prisma.partner.findMany({ where: { type: { not: "CIDB" } } });
  for (const p of partners) {
    const choice = b.consents?.[p.id];
    if (choice === undefined) continue;
    await setConsent(user.id, p.id, choice ? "GIVEN" : "DECLINED", assisted ? actor!.id : user.id);
  }
  if (user.mentorId) await notify(prisma, user.mentorId, `${user.name} registered and linked to you as mentor.`, `/learners/${user.id}`);

  const mentorNote = (b.mentorContact ?? "").trim() && mentorVia !== "named" ? "mentor-not-found" : null;
  const res = NextResponse.json({ ok: true, userId: user.id, learnerNumber: user.learnerNumber, assisted, mentorLinked: !!user.mentorId, mentorVia, mentorNote, home: assisted ? `/learners/${user.id}` : "/home?welcome=1" });
  if (!assisted) res.cookies.set(SESSION_COOKIE, createSessionToken(user.id, user.sessionEpoch), sessionCookieOptions);
  return res;
});
