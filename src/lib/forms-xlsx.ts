import ExcelJS from "exceljs";
import type { ProjectForCompliance } from "./compliance";
import { evaluateProject } from "./compliance";
import { A3_ETHNIC, A3_SUPPORTING_DOCS, equityToA3, type DocKey } from "./cidb-official";
import { PERSON_UPLOAD_COLUMNS, PERSON_UPLOAD_LISTS } from "./cidb-person-template";
import { CLASS_OF_WORKS } from "./constants";

const NAVY = "FF0B1F3A";
const GOLD = "FFF2A900";

function col(n: number) {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

type TaskRow = { activity: string; status: "Completed" | "In progress" };

/**
 * Form A3 (Project Interim Training Report) / Form A5 (Final Training Report), generated from
 * verified LMS data using the official cidb column structure (Sections A-E, one block per
 * beneficiary, practical tasks "as per logbook or POE" with Completed / In progress status).
 */
export async function buildFormA3A5(project: ProjectForCompliance, form: "A3" | "A5", tasksByLearner: Map<string, TaskRow[]>) {
  const { csdg } = evaluateProject(project);
  const wb = new ExcelJS.Workbook();
  wb.creator = "cidb LMS prototype - Team MHILE";
  wb.created = new Date();
  const ws = wb.addWorksheet("Sheet1", { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 } });

  const final = form === "A5";
  const docStart = final ? 12 : 11; // first supporting-docs column index (A5 adds Placement Duration)
  const headers: string[] = [
    "Learner/Candidates Full Name and Surname",
    "Gender: Male",
    "Gender: Female",
    ...A3_ETHNIC.map((e) => `Ethnic Group: ${e}`),
    "Identity Number (masked - POPIA)",
    "M1",
    "M2",
    "M3",
    "M4",
    "Placement Start Date",
    "Placement End Date",
    ...(final ? ["Placement Duration"] : []),
    "Occupation/Trade Description",
    "Description of Practical Task Completed (as per logbook or POE)",
    "Status",
    ...A3_SUPPORTING_DOCS.map((d) => d.label),
  ];
  // Re-index: name(1) gender(2-3) ethnic(4-8) id(9) methods(10-13) start(14) end(15) [duration(16)] trade task status docs
  const lastCol = headers.length;

  ws.mergeCells(1, 1, 1, lastCol);
  const title = ws.getCell(1, 1);
  title.value = final ? "FORM A5: FINAL TRAINING REPORT" : "FORM A3: PROJECT INTERIM TRAINING REPORT";
  title.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  title.alignment = { horizontal: "center" };

  let r = 3;
  const section = (label: string) => {
    ws.mergeCells(r, 1, r, lastCol);
    const c = ws.getCell(r, 1);
    c.value = label;
    c.font = { bold: true, color: { argb: NAVY } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GOLD } };
    r += 1;
  };
  const kv = (k: string, v: string | number) => {
    ws.getCell(r, 1).value = k;
    ws.getCell(r, 1).font = { bold: true };
    ws.mergeCells(r, 3, r, 8);
    ws.getCell(r, 3).value = v;
    r += 1;
  };

  section("Section A: Employer Information");
  if (final) {
    kv("cidb Employer Number", project.contractor.crsNumber);
    kv("Employer Name", project.contractor.name);
  } else {
    kv("Contractor Name", project.contractor.name);
    kv("CRS Number", project.contractor.crsNumber);
  }
  r += 1;
  section("Section B: Contract Data");
  kv("Tender Number", project.contractNumber);
  kv("Client", project.client);
  kv("Contract Title", project.name);
  kv("Tender Value (R)", Math.round(project.contractValue));
  kv("Contract Skills Development Goal (R)", Math.round(csdg.target));
  kv("SIP Number (If Applicable)", project.sipNumber ?? "N/A");
  kv("SIP Project Code (If Applicable)", project.sipProjectCode ?? "N/A");
  kv("Class of works / CSDG %", `${project.classOfWorks} - ${CLASS_OF_WORKS[project.classOfWorks]?.label ?? ""} - ${(csdg.pf * 100).toFixed(2)}%`);
  kv("CSDG achieved to date (R, Table 3 notional values)", Math.round(csdg.achieved));
  r += 1;
  section("SECTION C: Definitions and Beneficiary Information");
  for (const m of [
    "Method 1 (M1): structured workplace learning opportunities for learners towards the attainment of a part or a full occupational qualification;",
    "Method 2 (M2): structured workplace learning opportunities for apprentices or other artisan learners towards the attainment of a trade qualification leading to a listed trade subject to at least 60% of the artisan learners being holders of public TVET college qualifications;",
    "Method 3 (M3): work integrated learning opportunities for University of Technology or Comprehensive University students completing their national diplomas;",
    "Method 4 (M4): structured workplace learning opportunities for candidates towards registration in a professional category by a statutory council listed in Table 1 of the cidb Standard for Developing Skills Through Infrastructure Contracts.",
  ]) {
    ws.mergeCells(r, 1, r, lastCol);
    ws.getCell(r, 1).value = m;
    ws.getCell(r, 1).alignment = { wrapText: true };
    ws.getRow(r).height = 28;
    r += 1;
  }

  const hr = ws.getRow(r);
  headers.forEach((h, i) => {
    const c = hr.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    c.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
    c.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
  });
  hr.height = 60;
  r += 1;

  for (const p of project.placements) {
    const l = p.learner;
    const tasks = tasksByLearner.get(l.id) ?? [];
    const docs = JSON.parse(p.supportingDocs || "{}") as Partial<Record<DocKey, string>>;
    const rows = Math.max(1, tasks.length);
    for (let i = 0; i < rows; i++) {
      const row = ws.getRow(r + i);
      const t = tasks[i];
      if (i === 0) {
        row.getCell(1).value = l.name;
        row.getCell(2).value = l.gender === "Male" ? 1 : null;
        row.getCell(3).value = l.gender === "Female" ? 1 : null;
        const eth = equityToA3(l.equity);
        A3_ETHNIC.forEach((e, k) => (row.getCell(4 + k).value = e === eth ? 1 : null));
        row.getCell(9).value = l.idNumberMasked ?? "on file";
        row.getCell(9 + p.method).value = "X";
        row.getCell(14).value = p.startDate;
        row.getCell(15).value = p.endDate ?? null;
        if (final) row.getCell(16).value = `${p.months} months`;
        row.getCell(docStart + 5).value = p.trade;
        A3_SUPPORTING_DOCS.forEach((d, k) => (row.getCell(docStart + 8 + k).value = docs[d.key] ?? "No"));
      }
      row.getCell(docStart + 6).value = t?.activity ?? "-";
      row.getCell(docStart + 7).value = t?.status ?? "";
      for (let c = 1; c <= lastCol; c++) {
        row.getCell(c).border = { top: { style: "hair" }, bottom: { style: "hair" }, left: { style: "thin" }, right: { style: "thin" } };
        row.getCell(c).alignment = { wrapText: true, vertical: "top" };
        row.getCell(c).font = { size: 9 };
      }
    }
    r += rows;
  }

  r += 2;
  for (const [label, warrant] of [
    ["Section D: Declaration; Contractor Representative", "I, the undersigned warrant that: I am duly authorised to submit this notice on behalf of the Contractor; the contents of this notice are within my personal knowledge, and are to the best of my belief both true and correct."],
    ["Section E: Declaration; Employer's Representative", "I, the undersigned warrant that: the contents of this notice are within my personal knowledge, and are to the best of my belief both true and correct."],
  ] as const) {
    section(label);
    for (const f of ["Name of Representative (Title, Initials, Surname)", "Designation", "e-mail", "Mobile", "Office Telephone", "Date"]) kv(f, label.includes("Contractor") && f.startsWith("Name") ? project.contractor.contactName : label.includes("Contractor") && f === "Designation" ? project.contractor.contactDesignation : label.includes("Contractor") && f === "e-mail" ? project.contractor.contactEmail : "");
    ws.mergeCells(r, 1, r, lastCol);
    ws.getCell(r, 1).value = warrant;
    ws.getCell(r, 1).alignment = { wrapText: true };
    ws.getRow(r).height = 30;
    r += 1;
    kv("Signature", "");
    kv("Date completed", "");
    r += 1;
  }
  ws.getCell(r, 1).value = "Generated by the cidb LMS prototype from mentor-verified logbook data. Anonymised sample data. ID numbers are masked (POPIA); the full number is available on request from the contractor.";
  ws.getCell(r, 1).font = { italic: true, size: 8, color: { argb: "FF666666" } };

  ws.getColumn(1).width = 26;
  for (let c = 2; c <= 13; c++) ws.getColumn(c).width = c === 9 ? 16 : 6;
  for (let c = 14; c <= lastCol; c++) ws.getColumn(c).width = 13;
  ws.getColumn(docStart + 5).width = 18;
  ws.getColumn(docStart + 6).width = 42;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** The official PersonUpload_TemplateV1 layout (row 1 keys, row 2 labels, row 3 "Leave empty") with drop-down lists. */
export async function personUploadTemplate(sampleRows: Record<string, string>[] = []) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Persons");
  const lists = wb.addWorksheet("Sheet1");
  ws.addRow(PERSON_UPLOAD_COLUMNS.map((c) => c.key));
  ws.addRow(PERSON_UPLOAD_COLUMNS.map((c) => c.label));
  ws.addRow(PERSON_UPLOAD_COLUMNS.map(() => "Leave empty"));
  for (const s of sampleRows) ws.addRow(PERSON_UPLOAD_COLUMNS.map((c) => s[c.key] ?? ""));
  ws.getRow(1).font = { bold: true };
  ws.getRow(2).font = { italic: true, color: { argb: "FF555555" } };
  PERSON_UPLOAD_COLUMNS.forEach((_, i) => (ws.getColumn(i + 1).width = 18));

  const keys = Object.keys(PERSON_UPLOAD_LISTS);
  keys.forEach((k, i) => {
    const c = i * 2 + 1;
    lists.getCell(1, c).value = k;
    PERSON_UPLOAD_LISTS[k]!.forEach((v, j) => (lists.getCell(j + 2, c).value = v));
  });
  const listFor: Record<string, string> = {
    AlternateIDType: "AlternateIDType", Title: "Title", Gender: "Gender", Equity: "Equity", DisabilityStatus: "DisabilityStatus", HomeLanguage: "HomeLanguage",
    Nationality: "Nationality", CitizenResidenceStatus: "CitizenResidenceStatus", EmploymentStatus: "EmploymentStatus", AddressPreference: "AddressPreference",
    PhysicalCurrentMunicipality: "Municipality", PhysicalHomeMunicipality: "Municipality", PostalMunicipality: "Municipality",
    PhysicalCurrentUrbanRural: "UrbanRural", PhysicalHomeUrbanRural: "UrbanRural", PostalUrbanRural: "UrbanRural",
    PhysicalCurrentProvince: "Province", PhysicalHomeProvince: "Province", PostalProvince: "Province",
  };
  PERSON_UPLOAD_COLUMNS.forEach((c, i) => {
    const list = listFor[c.key];
    if (!list) return;
    const li = keys.indexOf(list);
    const lc = col(li * 2 + 1);
    const n = PERSON_UPLOAD_LISTS[list]!.length + 1;
    for (let row = 4; row <= 500; row++) {
      ws.getCell(row, i + 1).dataValidation = { type: "list", allowBlank: true, formulae: [`Sheet1!$${lc}$2:$${lc}$${n}`] };
    }
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Read rows from an uploaded PersonUpload workbook (xlsx) or CSV with the same header keys. */
export async function readPersonUpload(buf: Buffer, fileName: string): Promise<Record<string, string>[]> {
  let grid: string[][] = [];
  if (/\.csv$/i.test(fileName)) {
    grid = parseCsv(buf.toString("utf8"));
  } else {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Persons") ?? wb.worksheets[0];
    if (!ws) return [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals: string[] = [];
      for (let c = 1; c <= PERSON_UPLOAD_COLUMNS.length; c++) {
        const v = row.getCell(c).value as unknown;
        vals.push(cellText(v));
      }
      grid.push(vals);
    });
  }
  const headerIdx = grid.findIndex((r) => r[0]?.trim() === "IDNumber");
  if (headerIdx < 0) throw new Error("This is not the cidb PersonUpload template: first column must be 'IDNumber'.");
  const header = grid[headerIdx]!.map((h) => h.trim());
  const out: Record<string, string>[] = [];
  for (const r of grid.slice(headerIdx + 1)) {
    if (r.every((v) => !v || v.trim() === "" || v.trim() === "Leave empty")) continue;
    if (r[0] === "ID Number") continue; // label row
    const rec: Record<string, string> = {};
    header.forEach((h, i) => (rec[h] = (r[i] ?? "").trim()));
    out.push(rec);
  }
  return out;
}

function cellText(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) {
    const d = v;
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
  }
  if (typeof v === "object") {
    const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (o.richText) return o.richText.map((x) => x.text).join("");
    if (o.text) return String(o.text);
    if (o.result != null) return String(o.result);
  }
  return String(v);
}

function parseCsv(s: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (q) {
      if (ch === '"' && s[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(cur);
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else cur += ch;
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows
    .map((r) => r.map((v) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(","))
    .join("\r\n");
}
