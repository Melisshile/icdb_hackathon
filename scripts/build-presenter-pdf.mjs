import { writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const NAVY = rgb(0.07, 0.15, 0.32);
const GOLD = rgb(0.62, 0.46, 0.12);
const INK = rgb(0.13, 0.15, 0.18);
const MUTED = rgb(0.33, 0.36, 0.4);
const PAPER = rgb(1, 1, 1);
const BAND = rgb(0.95, 0.94, 0.91);
const RULE = rgb(0.82, 0.8, 0.74);

const W = 595.28;
const H = 841.89;
const M = 48;

const doc = await PDFDocument.create();
doc.setTitle("How to present the BUILD Passport");
doc.setAuthor("Team MHILE, Tshwane University of Technology");
doc.setSubject("Presenter steps for the cidb LMS Innovation Hackathon, 1-2 December 2026");
doc.setCreator("Team MHILE");

const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);

let page = doc.addPage([W, H]);
let y = H;

function newPage() {
  page = doc.addPage([W, H]);
  y = H - 36;
  page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: NAVY });
  page.drawRectangle({ x: 0, y: H - 12, width: W, height: 4, color: GOLD });
  y = H - 36;
}

function need(h) {
  if (y - h < 46) newPage();
}

function wrap(text, size, face, width) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (face.widthOfTextAtSize(next, size) <= width) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function paragraph(text, { size = 10.5, face = font, color = INK, gap = 4, indent = 0, width = W - M * 2 - indent } = {}) {
  const lines = wrap(text, size, face, width);
  const leading = size + 4;
  need(lines.length * leading + gap);
  for (const line of lines) {
    page.drawText(line, { x: M + indent, y: y - size, size, font: face, color });
    y -= leading;
  }
  y -= gap;
}

function heading(text) {
  need(36);
  y -= 8;
  page.drawText(text, { x: M, y: y - 16, size: 16, font: bold, color: NAVY });
  y -= 22;
  page.drawRectangle({ x: M, y, width: 72, height: 2.5, color: GOLD });
  y -= 14;
}

function subhead(text) {
  need(28);
  y -= 4;
  page.drawText(text, { x: M, y: y - 12, size: 12, font: bold, color: NAVY });
  y -= 20;
}

function bullet(text, color = INK) {
  const lines = wrap(text, 10.5, font, W - M * 2 - 16);
  const leading = 14.5;
  need(lines.length * leading + 3);
  page.drawRectangle({ x: M, y: y - 11, width: 5, height: 5, color: GOLD });
  lines.forEach((line, i) => {
    page.drawText(line, { x: M + 14, y: y - 12, size: 10.5, font, color });
    y -= leading;
  });
  y -= 2;
}

function say(text) {
  const lines = wrap(text, 10.5, font, W - M * 2 - 28);
  const boxH = 16 + lines.length * 14;
  need(boxH + 8);
  page.drawRectangle({ x: M, y: y - boxH, width: W - M * 2, height: boxH, color: BAND });
  page.drawRectangle({ x: M, y: y - boxH, width: 4, height: boxH, color: GOLD });
  page.drawText("SAY", { x: M + 14, y: y - 14, size: 8, font: bold, color: GOLD });
  let ty = y - 28;
  for (const line of lines) {
    page.drawText(line, { x: M + 14, y: ty, size: 10.5, font, color: INK });
    ty -= 14;
  }
  y -= boxH + 10;
}

function scene(time, title, steps) {
  need(36);
  page.drawRectangle({ x: M, y: y - 18, width: 78, height: 16, color: NAVY });
  page.drawText(time, { x: M + 8, y: y - 14, size: 9, font: bold, color: PAPER });
  page.drawText(title, { x: M + 88, y: y - 14, size: 12, font: bold, color: NAVY });
  y -= 28;
  for (const step of steps) {
    if (step.kind === "say") say(step.text);
    else bullet(step.text);
  }
  y -= 4;
}

function footer() {
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawRectangle({ x: 0, y: 0, width: W, height: 28, color: NAVY });
    p.drawText("Team MHILE  ·  Presenter guide  ·  Not for the projector", {
      x: M,
      y: 11,
      size: 8,
      font,
      color: rgb(0.85, 0.87, 0.9),
    });
    const label = `${i + 1} / ${pages.length}`;
    p.drawText(label, { x: W - M - font.widthOfTextAtSize(label, 8), y: 11, size: 8, font, color: rgb(0.85, 0.87, 0.9) });
  });
}

// Cover
page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: NAVY });
page.drawRectangle({ x: 0, y: H - 12, width: W, height: 12, color: GOLD });
page.drawText("TEAM MHILE", { x: M, y: H - 78, size: 11, font: bold, color: GOLD });
page.drawText("Tshwane University of Technology", { x: M, y: H - 96, size: 11, font, color: rgb(0.82, 0.86, 0.92) });
page.drawText("How to present", { x: M, y: H - 180, size: 18, font, color: rgb(0.82, 0.86, 0.92) });
page.drawText("the BUILD Passport", { x: M, y: H - 216, size: 32, font: bold, color: PAPER });
page.drawRectangle({ x: M, y: H - 236, width: 84, height: 3, color: GOLD });
const coverLines = [
  "A 12-minute room script for the cidb LMS.",
  "Use the fictional sample people. Do not register a real person",
  "on the projector.",
];
let cy = H - 280;
for (const line of coverLines) {
  page.drawText(line, { x: M, y: cy, size: 12, font, color: rgb(0.9, 0.92, 0.95) });
  cy -= 18;
}
const facts = [
  ["Live site", "https://icdbhackathon.vercel.app"],
  ["Sample door", "/demo   (room passphrase, then the sample list)"],
  ["Real product", "Home page: register, then a phone or email code"],
  ["Event", "cidb LMS Innovation Hackathon"],
  ["Place and dates", "National Construction Summit, Emperors Palace, 1-2 December 2026"],
  ["Team leader", "Hilaire Ntibashima"],
  ["Team", "Hilaire Ntibashima and Michael Sibanyoni"],
];
let fy = 470;
for (const [k, v] of facts) {
  page.drawText(k.toUpperCase(), { x: M, y: fy, size: 8, font: bold, color: GOLD });
  const lines = wrap(v, 11, font, W - M * 2);
  let vy = fy - 16;
  for (const line of lines) {
    page.drawText(line, { x: M, y: vy, size: 11, font, color: PAPER });
    vy -= 15;
  }
  fy = vy - 10;
}
page.drawText("The passphrase is not in this file. It is DEMO_GATE on Vercel.", {
  x: M,
  y: 36,
  size: 9,
  font,
  color: rgb(0.75, 0.8, 0.88),
});

// Body
newPage();
heading("What you are showing");
paragraph("One product, one sentence: a learner registers on a phone, keeps a logbook, a mentor seals the entry, a contractor finds people who match a vacancy, and cidb sees whether the contract is meeting the BUILD Skills Standard.");
paragraph("The home page is the real product. The /demo page is the sample walkthrough. People who register on the home page are real accounts. They do not appear in the sample list, and they cannot switch into the sample people.");
paragraph("Walk the sample people. That covers the software specification. A brand-new registration only covers the four registration steps.");

subhead("Suggested split");
bullet("Hilaire Ntibashima opens, shows the learner, and closes.");
bullet("Michael Sibanyoni drives the mentor seal, the contractor, and the cidb dashboard.");
bullet("Either person can drive the whole script. Agree who clicks before you walk in.");

heading("Thirty minutes before");
bullet("Use a private browser window. Sign out of personal accounts. Plug the laptop in.");
bullet("Open https://icdbhackathon.vercel.app/demo and enter the room passphrase.");
bullet("If the page says the walkthrough opens at the summit, the passphrase is shorter than 12 characters. Lengthen DEMO_GATE and redeploy before you go on. Do not discover this on stage.");
bullet("Confirm these names are on the list: Thando Ngcobo, Pieter van Wyk, Sibusiso Dlamini, Lindiwe Zulu, Naledi Khumalo.");
bullet("If the page says no sample accounts are loaded, stop. Do not reseed the hosted database, on stage or before it.");
bullet("Set the browser zoom to 125 percent. Hide the bookmarks bar. Close every other tab.");
bullet("Keep a phone on the same site only if you want to show the large buttons. Do not submit a real ID number.");
bullet("Keep this guide on a second device. Do not put this PDF on the projector.");

heading("The 12 minutes");
paragraph("Times are a guide. If you are long, drop the forms page and the CRS check. Do not drop the mentor seal or the consent withdrawal.");

scene("0:00", "Open on the home page", [
  { text: "Stay on the home page. Do not start inside /demo." },
  { kind: "say", text: "We are Team MHILE from Tshwane University of Technology. Hilaire Ntibashima is the team leader. This is the BUILD Passport: registration, the logbook, the mentor's seal, and the contractor's training duty under the Standard, in one place." },
  { kind: "say", text: "The people in the next few minutes are fictional. A person who registers on this home page is a real account, and we will not register anyone on this screen." },
]);

scene("1:00", "The learner: Thando Ngcobo", [
  { text: "Go to /demo. Enter the passphrase if the page asks. Open Thando Ngcobo, the SACQSP candidate in Giyani." },
  { text: "Show the passport home, then one logbook entry: the outcome and the hours." },
  { text: "Point at the mentor's name. The entry is still waiting for a seal." },
  { kind: "say", text: "The entry is not official until the mentor seals it. A full progress bar is not the same thing as every official activity being signed. The label next to the bar is what has been signed." },
]);

scene("2:30", "The mentor seals it: Pieter van Wyk", [
  { text: "Return to /demo and open Pieter van Wyk, PrQS." },
  { text: "Open the sign-off queue. Approve one pending entry. Read the comment out loud as you type it." },
  { text: "Open the public verify link, or read the code on the sealed entry and open /verify and that code." },
  { kind: "say", text: "Anyone with this code can check who sealed the entry, and when. They do not receive the ID number, and they do not receive the evidence file." },
]);

scene("4:30", "The contractor: Sibusiso Dlamini", [
  { text: "Return to /demo. Open Sibusiso Dlamini at Ubuntu Build & Civils." },
  { text: "Show BUILD on the contract. Name Giyani as the Standard's worked example." },
  { text: "Open vacancies and point at the live audience count. Do not open a list of learners from that count." },
  { kind: "say", text: "Giyani follows the Standard's worked example. The training value is CSDG, which is St times Pf. The contractor sees how many learners match the vacancy. The screen shows a count, not their names." },
]);

scene("6:00", "The forms the Standard already uses", [
  { text: "From the contractor's project, open Form A2. If you have time, open A3 or A5 as well." },
  { text: "A2 is the baseline training plan, due within 30 days of award. A3 is the interval report. A5 is the close-out." },
  { kind: "say", text: "These are the forms the Standard already asks for. The logbook fills them. The site does not ask the contractor to keep a second spreadsheet." },
]);

scene("7:15", "cidb's view: Naledi Khumalo", [
  { text: "Return to /demo. Open Naledi Khumalo." },
  { text: "Show the national dashboard. Apply one filter, province, then clear it." },
  { text: "Open BUILD across contracts. Mthatha has no Form A2. Point at that gap. Do not apologise for it. It is the check working." },
  { kind: "say", text: "cidb sees registrations, placements, and which contracts are behind on the forms. The ID number is kept as a code. The number itself is not stored." },
]);

scene("8:45", "Consent, then withdrawal", [
  { text: "Return to /demo. Open Lindiwe Zulu at SACQSP." },
  { text: "Show that the list is only learners who turned sharing on." },
  { text: "Return to Thando. Open consent. Withdraw one partner. Read the receipt." },
  { text: "Return to Naledi and open the integration log. Show the withdrawal." },
  { kind: "say", text: "A professional body sees only the learners who agreed. Withdrawal deletes that record from the learner database. Today that database is our built-in mock. cidb has not issued the official API, and this push is not the live CBE system." },
]);

scene("10:30", "One true CRS, then stop", [
  { text: "Open the contractor CRS check. Use a CRS number that the live register has already returned. Do not use Ubuntu 10045821, Masakhane 10078344, or Lebowa 10102217. Those are fictional and will not verify." },
  { text: "If the register is slow, wait. It often takes several seconds. If it does not answer, say it did not answer. Do not say the company is missing." },
  { kind: "say", text: "A sample contractor is labelled Demo. It is not a verified grade. We only call a company verified when the live register returns that exact CRS." },
]);

scene("11:30", "Close on the home page", [
  { text: "Go back to the home page. Point at the four steps and do not submit the form." },
  { kind: "say", text: "A new learner does four steps: who they are, a phone or email code, their details, and consent that starts turned off. What cidb still has to supply is the official learner database, a projects register, staff sign-in, and a database in South Africa. Today you have seen the software specification, on the sample people." },
  { text: "Stop talking. Ask for questions." },
]);

heading("If you are short of time");
bullet("Keep the open, Thando, Pieter's seal and the public verify link, Lindiwe and the withdrawal, and the close.");
bullet("Drop the forms, the province filter, and the CRS check first.");

heading("Do not do these things");
bullet("Do not register a real name, a real ID number, or a personal email on the projector.");
bullet("Do not read out a one-time code that was sent to a real phone or a real inbox.");
bullet("Do not reseed the hosted database. Do not open .env or the Vercel settings on the projector.");
bullet("Do not say the learner-database push is cidb's live system.");
bullet("Do not say a sample contractor was verified, and do not say the database is in South Africa.");
bullet("Do not say a green bar means every official activity is signed.");
bullet("Do not paste the room passphrase into a slide, a chat, or this file.");

heading("If something goes wrong");
bullet("The demo page says it opens at the summit: the passphrase is not ready. Stay on the home page and talk through the four steps without submitting.");
bullet("The first page takes about a minute: that is a cold start. Wait once. Do not refresh over and over.");
bullet("The sample list is empty: do not reseed. Tell the room the sample set is not loaded and use the home-page story.");
bullet("The sign-off queue is empty: open an entry that is already sealed and show its verify code.");
bullet("You opened the wrong person: go back to /demo and pick the name again. There is no need to explain the mis-click.");
bullet("The CRS check spins: say the register is hosted outside South Africa and takes a few seconds.");

heading("Who is who");
paragraph("Open each person from /demo. Do not try to sign in as them with a code.");

const rows = [
  ["Thando Ngcobo", "Learner, SACQSP, Giyani", "Passport, a logbook entry, consent"],
  ["Pieter van Wyk", "Mentor, PrQS", "Approve one entry, then the public seal"],
  ["Sibusiso Dlamini", "Contractor, Ubuntu", "BUILD, Giyani, vacancy count, forms"],
  ["Naledi Khumalo", "cidb administrator", "National dashboard, BUILD, integration log"],
  ["Lindiwe Zulu", "SACQSP partner", "Only learners who consented"],
  ["Lerato Mokoena", "Student, TUT civil", "Use only if asked about WIL"],
  ["Sipho K.", "Trade learner, Giyani", "Use only if asked about the site logbook"],
];
const col = [150, 150, W - M * 2 - 300];
need(22 + rows.length * 28);
page.drawRectangle({ x: M, y: y - 18, width: W - M * 2, height: 18, color: NAVY });
let x = M + 6;
["Person", "Role", "Open this"].forEach((label, i) => {
  page.drawText(label, { x, y: y - 13, size: 9, font: bold, color: PAPER });
  x += col[i];
});
y -= 18;
rows.forEach((row, r) => {
  if (r % 2 === 0) page.drawRectangle({ x: M, y: y - 22, width: W - M * 2, height: 22, color: BAND });
  let cx = M + 6;
  row.forEach((cell, i) => {
    page.drawText(cell, { x: cx, y: y - 15, size: 9, font: i === 0 ? bold : font, color: INK });
    cx += col[i];
  });
  y -= 22;
});
y -= 14;

heading("Answers you can give");

const answers = [
  ["Is this cidb's live system?", "No. It is Team MHILE's hackathon system on a public address. It is not an official cidb production system."],
  ["Where is the data kept?", "The hosted database is not in South Africa yet. A real registration records cross-border consent. We do not mark the system as resident in South Africa until the database itself is."],
  ["Can you send me the code?", "Not to a stranger's phone, and not from the projector. Sample people are opened from /demo. A real SMS needs Twilio, and a real Gmail needs a 16-letter Google App Password. The normal Gmail password is refused."],
  ["What about POPIA?", "Sharing starts off. Each choice has a receipt. The person can withdraw it, and can ask for erasure of their identity and evidence. Verified hours and the audit chain remain. The chain is hashed, so old rows are not deleted."],
  ["Are the logbooks the official ones?", "The N Diploma civil activities and the SACQSP areas from cidb's 29 November pack are in the product. Hour targets on those templates are Team MHILE planning choices. The N Diploma logbook counts signed activities."],
  ["What is still missing for cidb to run this?", "The official learner-database API, a projects register, staff single sign-on, permission to keep grades, and hosting in South Africa. The demo door would also be closed."],
];
for (const [q, a] of answers) {
  need(36);
  paragraph(q, { size: 11, face: bold, color: NAVY, gap: 2 });
  paragraph(a, { gap: 8 });
}

paragraph("Team MHILE, Tshwane University of Technology. Team leader: Hilaire Ntibashima. Michael Sibanyoni. 1 December 2026.", {
  size: 9,
  color: MUTED,
  gap: 0,
});

footer();

const bytes = await doc.save();
const out = "docs/BUILD-Passport-how-to-present.pdf";
writeFileSync(out, bytes);
console.log(JSON.stringify({ pages: doc.getPageCount(), bytes: bytes.length, file: out }));
