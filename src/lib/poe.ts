import { createHash, randomBytes } from "node:crypto";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { prisma } from "./db";
import { audit } from "./audit";
import { parseOutcomes } from "./templates";
import { progressFrom } from "./progress";
import { fmtDate, groupCode } from "./format";
import { RATING_SCALE, SITE_LOGBOOK_BUILDING } from "./cidb-official";

/** WinAnsi-safe text for the standard PDF fonts */
function t(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

export async function loadPoe(learnerId: string) {
  return prisma.user.findUnique({
    where: { id: learnerId },
    include: {
      template: { include: { issuer: true } },
      mentor: true,
      institution: true,
      professionalBody: true,
      placements: { include: { project: { include: { contractor: true } }, supervisor: true } },
      evaluationsReceived: { include: { supervisor: true }, orderBy: { date: "asc" } },
      entries: {
        orderBy: { date: "asc" },
        include: { evidence: true, project: true, signOffs: { include: { mentor: true }, orderBy: { createdAt: "desc" } } },
      },
    },
  });
}

export type PoeData = NonNullable<Awaited<ReturnType<typeof loadPoe>>>;

export function poeJson(l: PoeData, verifyCode: string, baseUrl: string) {
  const outcomes = parseOutcomes(l.template?.outcomes ?? "[]");
  const approved = l.entries.filter((e) => e.status === "APPROVED");
  return {
    schema: "cidb-lms.poe.v1",
    verifyCode,
    verifyUrl: `${baseUrl}/verify/${verifyCode}`,
    generatedAt: new Date().toISOString(),
    learner: {
      learnerNumber: l.learnerNumber,
      name: l.name,
      type: l.learnerType,
      discipline: l.discipline,
      level: l.level,
      qualification: l.qualification,
      institution: l.institution?.name ?? l.institutionName,
      professionalBody: l.professionalBody?.name ?? null,
      mentor: l.mentor ? `${l.mentor.name}${l.mentor.title ? " " + l.mentor.title : ""}` : null,
    },
    template: l.template ? { code: l.template.code, name: l.template.name, issuer: l.template.issuer.name, requiredHours: l.template.requiredHours, outcomes: outcomes.map(({ activities: _activities, ...o }) => o) } : null,
    placements: l.placements.map((p) => ({ project: p.project.name, contract: p.project.contractNumber, contractor: p.project.contractor.name, method: p.method, trade: p.trade, start: p.startDate, end: p.endDate })),
    entries: approved.map((e) => ({
      date: e.date.toISOString().slice(0, 10),
      outcome: e.outcomeCode,
      activity: e.activity,
      hours: e.hours,
      project: e.project?.name ?? null,
      evidence: e.evidence.map((v) => ({ file: v.fileName, sha256: v.sha256 })),
      signOff: e.signOffs[0] ? { by: e.signOffs[0].mentor.name, at: e.signOffs[0].createdAt, verifyCode: e.signOffs[0].verifyCode, digest: e.signOffs[0].digest } : null,
    })),
    siteEvaluations: l.evaluationsReceived.map((v) => ({ section: v.sectionCode, date: v.date, supervisor: v.supervisor.name, average: v.average, digest: v.digest })),
  };
}

/** LOG-5: Portfolio of Evidence as a PDF file with a QR verification code. */
export async function generatePoe(learnerId: string, actorId: string, baseUrl: string, format: "pdf" | "json") {
  const l = await loadPoe(learnerId);
  if (!l) throw new Error("Learner not found");
  const prog = progressFrom(l);
  const verifyCode = "POE-" + groupCode(randomBytes(8).toString("hex"));
  const json = poeJson(l, verifyCode, baseUrl);

  let bytes: Uint8Array;
  if (format === "json") bytes = new TextEncoder().encode(JSON.stringify(json, null, 2));
  else bytes = await renderPdf(l, prog, json, verifyCode, baseUrl);

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const exp = await prisma.poeExport.create({ data: { learnerId, verifyCode, sha256, format, entryCount: json.entries.length, hours: prog.verified } });
  await audit(prisma, { actorId, action: "POE_EXPORTED", entityType: "PoeExport", entityId: exp.id, detail: { verifyCode, format, sha256, entries: json.entries.length } });
  return { bytes, verifyCode, sha256, fileName: `PoE_${l.learnerNumber}_${new Date().toISOString().slice(0, 10)}.${format}` };
}

async function renderPdf(l: PoeData, prog: ReturnType<typeof progressFrom>, json: ReturnType<typeof poeJson>, verifyCode: string, baseUrl: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Portfolio of Evidence - ${l.learnerNumber}`);
  pdf.setAuthor("cidb LMS (Team MHILE)");
  pdf.setSubject("Verified digital logbook and Portfolio of Evidence");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.04, 0.12, 0.23);
  const gold = rgb(0.95, 0.66, 0);
  const grey = rgb(0.38, 0.42, 0.48);
  const W = 595.28, H = 841.89, M = 42;

  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const newPage = () => {
    page = pdf.addPage([W, H]);
    y = H - M;
    footer();
  };
  const footer = () => {
    page.drawText(t(`cidb LMS - Portfolio of Evidence ${l.learnerNumber} - verify at ${baseUrl}/verify/${verifyCode}`), { x: M, y: 22, size: 7, font, color: grey });
    page.drawText(l.demoPersona ? "Sample person" : "Team MHILE", { x: W - M - 70, y: 22, size: 7, font, color: grey });
  };
  const ensure = (h: number) => {
    if (y - h < 50) newPage();
  };
  const text = (s: string, x: number, size = 9, f: PDFFont = font, color = rgb(0.1, 0.1, 0.12)) => page.drawText(t(s), { x, y, size, font: f, color });
  const wrap = (s: string, width: number, size: number, f: PDFFont = font) => {
    const words = t(s).split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? cur + " " + w : w;
      if (f.widthOfTextAtSize(next, size) > width && cur) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines;
  };

  // Header band
  page.drawRectangle({ x: 0, y: H - 96, width: W, height: 96, color: navy });
  page.drawRectangle({ x: 0, y: H - 100, width: W, height: 4, color: gold });
  page.drawText("cidb", { x: M, y: H - 52, size: 26, font: bold, color: gold });
  page.drawText("Learner Management System", { x: M + 62, y: H - 44, size: 11, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Portfolio of Evidence - verified digital logbook", { x: M + 62, y: H - 60, size: 10, font, color: rgb(0.85, 0.88, 0.92) });
  page.drawText(t(`Generated ${fmtDate(new Date())}`), { x: M + 62, y: H - 76, size: 8, font, color: rgb(0.7, 0.75, 0.82) });

  const qr = await QRCode.toBuffer(`${baseUrl}/verify/${verifyCode}`, { margin: 1, width: 220, errorCorrectionLevel: "M" });
  const qrImg = await pdf.embedPng(qr);
  page.drawImage(qrImg, { x: W - M - 74, y: H - 90, width: 74, height: 74 });
  footer();
  y = H - 128;

  text(l.name, M, 16, bold, navy);
  y -= 16;
  text(`${l.learnerNumber}  |  ${l.learnerType ?? ""}  |  ${l.discipline ?? ""}  |  ${l.level ?? ""}`, M, 9, font, grey);
  y -= 22;

  const rows: [string, string][] = [
    ["Logbook template", l.template ? `${l.template.name} (${l.template.issuer.name})` : "-"],
    ["Qualification", l.qualification ?? "-"],
    ["Institution", l.institution?.name ?? l.institutionName ?? "-"],
    ["Professional body", l.professionalBody?.name ?? "-"],
    ["Mentor / supervisor", l.mentor ? `${l.mentor.name} ${l.mentor.title ?? ""}  (${l.mentor.registrationNumber ?? "reg. no. on file"})` : "-"],
    ["Placement(s)", l.placements.map((p) => `${p.project.name} - ${p.project.contractor.name} (Method ${p.method}, ${p.trade})`).join("; ") || "-"],
    ["Verified hours", `${prog.verified.toFixed(1)} of ${prog.required} required (${Math.round(prog.hoursPct * 100)}%)`],
    ["PoE readiness", `${Math.round(prog.poeReadiness * 100)}%  -  ${json.entries.length} verified entries, ${prog.evidence} evidence files`],
    ["Verification code", verifyCode],
  ];
  for (const [k, v] of rows) {
    const lines = wrap(v, W - 2 * M - 130, 9);
    ensure(lines.length * 12 + 4);
    text(k, M, 9, bold, navy);
    for (const ln of lines) {
      text(ln, M + 130, 9);
      y -= 12;
    }
    y -= 3;
  }

  // Outcome coverage
  y -= 8;
  ensure(30);
  text("Competency / outcome coverage", M, 12, bold, navy);
  y -= 16;
  for (const c of prog.coverage) {
    ensure(16);
    text(`${c.code}${c.activitiesRequired ? ` [${c.activitiesDone}/${c.activitiesRequired} codes]` : ""}  ${c.title}`.slice(0, 70), M, 8.5);
    const bx = M + 330, bw = 150;
    page.drawRectangle({ x: bx, y: y - 1, width: bw, height: 7, color: rgb(0.9, 0.92, 0.95) });
    page.drawRectangle({ x: bx, y: y - 1, width: bw * c.pct, height: 7, color: rgb(0.06, 0.6, 0.42) });
    text(`${c.hours.toFixed(1)} / ${c.targetHours} h`, bx + bw + 8, 8, font, grey);
    y -= 13;
  }

  // Entries
  y -= 10;
  ensure(40);
  text("Verified logbook entries", M, 12, bold, navy);
  y -= 16;
  // Outcome needs ~38 pt in bold 8 pt, so Activity starts 46 pt after it (the header used to overlap).
  const cols = [M, M + 54, M + 100, M + 332, M + 372];
  const head = () => {
    page.drawRectangle({ x: M - 4, y: y - 3, width: W - 2 * M + 8, height: 14, color: rgb(0.93, 0.95, 0.97) });
    ["Date", "Outcome", "Activity", "Hours", "Signed off by / verify code"].forEach((h, i) => text(h, cols[i]!, 8, bold, navy));
    y -= 16;
  };
  head();
  for (const e of json.entries) {
    const lines = wrap(e.activity, 224, 8);
    const so = e.signOff ? `${e.signOff.by}, ${fmtDate(e.signOff.at)}` : "-";
    const h = Math.max(lines.length, 2) * 10 + 6;
    if (y - h < 50) {
      newPage();
      head();
    }
    text(e.date, cols[0]!, 8);
    text(e.outcome, cols[1]!, 8);
    lines.forEach((ln, i) => page.drawText(ln, { x: cols[2]!, y: y - i * 10, size: 8, font }));
    text(e.hours.toFixed(1), cols[3]!, 8);
    text(so.slice(0, 34), cols[4]!, 7.5);
    page.drawText(t(e.signOff?.verifyCode ?? ""), { x: cols[4]!, y: y - 10, size: 7, font, color: grey });
    if (e.evidence.length) page.drawText(t(`Evidence: ${e.evidence.map((v) => `${v.file} (sha256 ${v.sha256.slice(0, 10)})`).join(", ")}`).slice(0, 110), { x: cols[2]!, y: y - lines.length * 10, size: 6.5, font, color: grey });
    y -= h + (e.evidence.length ? 6 : 0);
    page.drawLine({ start: { x: M - 4, y: y + 4 }, end: { x: W - M + 4, y: y + 4 }, thickness: 0.3, color: rgb(0.85, 0.87, 0.9) });
  }
  if (json.entries.length === 0) {
    text("No verified entries yet.", M, 9, font, grey);
    y -= 14;
  }

  // Site logbook evaluations (official cidb Learner Site Logbook rubric)
  if (l.evaluationsReceived.length) {
    y -= 12;
    ensure(40);
    text("cidb Learner Site Logbook - supervisor evaluations (scale 1-4)", M, 12, bold, navy);
    y -= 16;
    for (const ev of l.evaluationsReceived) {
      const sec = SITE_LOGBOOK_BUILDING.find((s) => s.code === ev.sectionCode);
      const label = RATING_SCALE.find((r) => r.value === Math.round(ev.average))?.label ?? "";
      ensure(14);
      text(`${fmtDate(ev.date)}  ${sec?.title ?? ev.sectionCode}`, M, 8.5);
      text(`${ev.average.toFixed(1)} - ${label}`, M + 330, 8.5, bold);
      text(ev.supervisor.name, M + 430, 8, font, grey);
      y -= 13;
    }
  }

  y -= 16;
  ensure(60);
  const decl = wrap(
    "Each entry above was signed off in the cidb LMS by the named mentor or supervisor. Every sign-off stores a SHA-256 digest over the entry, its evidence file hashes, the decision and the time, and is recorded in a hash-chained audit trail. Scan the QR code or open the verification link to confirm that this portfolio and each sign-off are authentic.",
    W - 2 * M,
    8,
  );
  for (const ln of decl) {
    text(ln, M, 8, font, grey);
    y -= 11;
  }
  return pdf.save();
}
