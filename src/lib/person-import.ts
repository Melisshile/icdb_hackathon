import { prisma } from "./db";
import { audit } from "./audit";
import { checkSaId, hashId, maskId } from "./said";
import { PERSON_UPLOAD_LISTS } from "./cidb-person-template";
import { withLearnerNumber } from "./learner-number";

export type ImportDefaults = { learnerType: string; discipline: string; level: string; mentorId?: string | null; templateId?: string | null };

function normProvince(p: string) {
  const v = p.trim();
  if (v === "Freestate") return "Free State";
  return v;
}

/** REG-6: practitioner registers learners in bulk with the official cidb PersonUpload template. */
export async function importPersons(rows: Record<string, string>[], actorId: string, fileName: string, defaults: ImportDefaults) {
  const errors: { row: number; message: string }[] = [];
  let created = 0;
  const createdIds: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const rowNo = i + 4; // data starts on spreadsheet row 4 in the official template
    const id = r.IDNumber ?? "";
    const first = r.FirstName?.trim();
    const surname = r.Surname?.trim();
    if (!first || !surname) {
      errors.push({ row: rowNo, message: "FirstName and Surname are required" });
      continue;
    }
    if (!id && !r.AlternateIDType) {
      errors.push({ row: rowNo, message: "IDNumber or AlternateIDType is required" });
      continue;
    }
    for (const [key, list] of [["Gender", "Gender"], ["Equity", "Equity"], ["EmploymentStatus", "EmploymentStatus"], ["DisabilityStatus", "DisabilityStatus"]] as const) {
      if (r[key] && !PERSON_UPLOAD_LISTS[list]!.includes(r[key]!)) errors.push({ row: rowNo, message: `${key} '${r[key]}' is not in the cidb list (row still imported)` });
    }
    let eligibility = "PENDING";
    let idHash: string | null = null;
    if (id) {
      const chk = checkSaId(id);
      if (!chk.valid) {
        errors.push({ row: rowNo, message: `${first} ${surname}: ${chk.reason}` });
        continue;
      }
      idHash = hashId(id);
      if (await prisma.user.findUnique({ where: { idNumberHash: idHash } })) {
        errors.push({ row: rowNo, message: `${first} ${surname}: already registered (an individual is only counted once, Standard 3.2.3)` });
        continue;
      }
      eligibility = "VERIFIED";
    }
    const email = r.Email?.toLowerCase() || null;
    const phone = r.CellPhoneNumber || null;
    if (email && (await prisma.user.findUnique({ where: { email } }))) {
      errors.push({ row: rowNo, message: `${email} is already registered` });
      continue;
    }
    if (phone && (await prisma.user.findUnique({ where: { phone } }))) {
      errors.push({ row: rowNo, message: `${phone} is already registered` });
      continue;
    }
    const pref = r.AddressPreference || "Physical Current Address";
    const pre = pref === "Postal Address" ? "Postal" : pref === "Physical Home Address" ? "PhysicalHome" : "PhysicalCurrent";
    const user = await withLearnerNumber((learnerNumber) => prisma.user.create({
      data: {
        role: "LEARNER",
        name: `${first} ${surname}`,
        firstName: first,
        surname,
        title: r.Title || null,
        initials: r.Initials || first[0],
        idNumberHash: idHash,
        idNumberMasked: id ? maskId(id) : null,
        alternateIdType: r.AlternateIDType || null,
        gender: r.Gender || null,
        equity: r.Equity || null,
        disabilityStatus: r.DisabilityStatus || null,
        homeLanguage: r.HomeLanguage || null,
        nationality: r.Nationality || null,
        citizenResidenceStatus: r.CitizenResidenceStatus || null,
        employmentStatus: r.EmploymentStatus || null,
        email,
        phone,
        municipality: r[`${pre}Municipality`] || r.PhysicalCurrentMunicipality || null,
        urbanRural: r[`${pre}UrbanRural`] || r.PhysicalCurrentUrbanRural || null,
        province: normProvince(r[`${pre}Province`] || r.PhysicalCurrentProvince || "") || null,
        learnerType: defaults.learnerType,
        discipline: defaults.discipline,
        level: defaults.level,
        mentorId: defaults.mentorId || null,
        templateId: defaults.templateId || null,
        learnerNumber,
        registeredVia: "ASSISTED",
        eligibilityStatus: eligibility,
      },
    }));
    created++;
    createdIds.push(user.id);
  }
  const batch = await prisma.importBatch.create({
    data: { fileName, uploadedById: actorId, rows: rows.length, created, skipped: rows.length - created, errors: JSON.stringify(errors) },
  });
  await audit(prisma, { actorId, action: "BULK_IMPORT", entityType: "ImportBatch", entityId: batch.id, detail: { fileName, rows: rows.length, created, template: "PersonUpload_TemplateV1" } });
  return { batch, created, errors, createdIds };
}
