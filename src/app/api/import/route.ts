import { ApiError, apiUser, handle } from "@/lib/auth";
import { ok } from "@/lib/http";
import { readPersonUpload } from "@/lib/forms-xlsx";
import { importPersons } from "@/lib/person-import";
import { DISCIPLINES, LEARNER_TYPES, LEVELS } from "@/lib/constants";

/** REG-6: bulk registration with the official cidb PersonUpload template (XLSX or CSV). */
export const POST = handle(async (req: Request) => {
  const u = await apiUser(["ADMIN", "CONTRACTOR", "MENTOR"]);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new ApiError(422, "Choose the completed PersonUpload spreadsheet.");
  if (file.size > 5 * 1024 * 1024) throw new ApiError(422, "File is larger than 5 MB.");
  const learnerType = String(form.get("learnerType") ?? "LEARNER");
  const discipline = String(form.get("discipline") ?? "Building / Bricklaying");
  const level = String(form.get("level") ?? LEVELS[0]);
  if (!(LEARNER_TYPES as readonly string[]).includes(learnerType) || !(DISCIPLINES as readonly string[]).includes(discipline) || !(LEVELS as readonly string[]).includes(level)) throw new ApiError(422, "Choose type, discipline and level.");
  let rows;
  try {
    rows = await readPersonUpload(Buffer.from(await file.arrayBuffer()), file.name);
  } catch (e) {
    throw new ApiError(422, (e as Error).message || "Could not read the spreadsheet.");
  }
  if (rows.length === 0) throw new ApiError(422, "No learner rows found below the header rows.");
  if (rows.length > 500) throw new ApiError(422, "Up to 500 rows per upload.");
  const templateId = discipline === "Electrician (Trade)" ? "t-qcto-elec" : discipline === "Civil Engineering" && learnerType !== "CANDIDATE" && level === "TVET N4-N6" ? "t-ndip-civ" : learnerType === "STUDENT" ? "t-tut-civ" : learnerType === "CANDIDATE" ? (discipline === "Quantity Surveying" ? "t-sacqsp" : "t-ecsa-cet") : "t-cidb-bld";
  const res = await importPersons(rows, u.id, file.name, { learnerType, discipline, level, templateId, mentorId: u.role === "MENTOR" ? u.id : null });
  return ok({ batchId: res.batch.id, rows: rows.length, created: res.created, errors: res.errors }, 201);
});
