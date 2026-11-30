# cidb Learner Management System — BUILD Passport (prototype)

**cidb LMS Innovation Hackathon 2026 · Team MHILE · Tshwane University of Technology**
Hilaire Ntibashima & Michael Sibanyoni

A mobile-first Learner Management System for the Construction Industry Development Board (cidb). It registers learners, students and candidates, digitises the logbook and mentor sign-off, matches learners to vacancies and tracks BUILD Skills Standard compliance (the CSDG and Forms A2–A5). It also pushes consented, verified summaries to a mock CBE Built Environment National Logbook (BNL).

The laptop copy uses Next.js and SQLite, and the sample people are fictional. The hosted copy uses Postgres. A person who registers is not one of the sample accounts.

---

## 1. Run it on Windows (Command Prompt)

You need **Node.js 20.9 or newer** (tested on Node 24 and 26) and npm. These are `cmd.exe` commands. The same `npm` lines work in PowerShell.

```bat
cd path\to\icdb_hackathon
npm install
npm run setup
npm run dev
```

`npm install` creates `.env` from `.env.example` when that file is missing, and generates the Prisma client. `npm run setup` creates `prisma\dev.db`, applies the schema, and loads the sample data. The app is at http://localhost:3000.

For a production-speed demo, use `npm run build` and then `npm start`.

The home page is the real product: register, then sign in with a phone or email code. The sample walkthrough is a separate page at http://localhost:3000/demo. Sample people are marked in the database. A person who registers is not one of them, and the role switcher only appears for sample personas. Codes stay on screen until `SMS_PROVIDER` or `EMAIL_PROVIDER` is set, because no SMS gateway is connected yet. The check, the account, and the logbook are the same path a real user will use.

## Host on Vercel and Prisma Postgres

Stay on the Prisma version already in this project. In the Vercel dashboard, open Storage, choose Prisma Postgres, create a database, and connect it to this project. That sets `DATABASE_URL` (direct) and `DATABASE_URL_POOLED` (use this for the app). Also set:

```bat
DEMO_MODE=false
DEMO_ENABLED=true
SESSION_SECRET=a-long-random-string-you-keep-secret
```

Leave `DEMO_ENABLED=true` for the summit and set `DEMO_GATE` to a room passphrase of at least 12 characters (a short phrase of four or more words is easiest to read out). Tell the judges in the room; never commit it. On Vercel, `/demo` shows a friendly "opens at the summit" card until a strong enough passphrase is set, so the public URL is not an admin login. `DEMO_GATE_MIN_LENGTH` (default 12, never below 8) sets the minimum. Set `DEMO_ENABLED=false` when the sample door should close. Real registration on `/` keeps working either way.

Sample one-time codes (`OTP_DEMO_ALLOWLIST=*.demo`) are shown on screen only after the room passphrase is entered on `/demo`, only for sample people (`demoPersona`) or brand-new `.demo` registrations, and never for roles in `OTP_DEMO_DENY_ROLES` (default `ADMIN`; admins use the one-click buttons on `/demo`). Real accounts never see a code. Shared sample logins may ask for up to `OTP_DEMO_MAX_ISSUES` codes per 10 minutes (default 30); real accounts keep the strict limit of 5. The code request never says whether an account exists.

Other settings added on 30 Nov 2026: `LOGBOOK_MAX_DAILY_HOURS` (default 14, allowed 8-24) caps one day's logbook hours, including the sum of entries on the same day. `DEFAULT_MENTOR_EMAIL` links self-registered learners to that mentor when they do not name one (they can also link a mentor later from Home). `CIDB_REGISTER_API_URL` turns on the live cidb Register of Contractors check; the fictional seed contractors always show a readable "sample, not on the live register" result.

The Vercel build runs `prisma migrate deploy` when `DATABASE_URL` starts with `postgres`, then `npm run seed:reference`. That upserts partners and logbook templates only. It does not create people.

### Reseed the hosted demo data (one command, guarded)

Run this from the laptop, only while nobody has registered for real. It wipes the hosted database and reloads the fictional sample data.

```bat
cd /d C:\Users\Administrator\Downloads\dev\n1\icdb_hackathon
set RESEED_DATABASE_URL=postgres://USER:PASSWORD@db.prisma.io:5432/postgres?sslmode=require
npm run reseed:live
```

That first run is a dry run: it changes nothing and lists how many users are sample, erased or real (learner numbers only). If it reports real registrations it refuses; do not force it. When the dry run is clean, run the printed command, for example:

```bat
npm run reseed:live -- --yes --confirm-host=db.prisma.io --allow-erased
```

`--allow-erased` is needed only when the dry run lists erased records (people who already used "erase my data"). The script applies migrations, marks the sample people, runs the demo seed with `SEED_RESET=yes`, prints PASS/FAIL checks (personas per role, consents, vacancies, N Diploma learners, BNL records) and switches Prisma back to the laptop SQLite database. It reads the URL only from `RESEED_DATABASE_URL`, never prints it, and refuses pooled hosts and `prisma+postgres://` URLs. Close the window afterwards (or `set RESEED_DATABASE_URL=`) so the URL does not linger. Safe to repeat.

The older manual steps still work: `set DATABASE_URL=...`, `set DIRECT_URL=%DATABASE_URL%`, `set SEED_RESET=yes`, `npx prisma migrate deploy`, `npm run seed:demo`. `npm run seed:demo` refuses to run once any user has `demoPersona` false. Do not set `SEED_FORCE` to get past that.

Also set `BNL_API_KEY` to a long random value. On Vercel the public demo key is rejected.

Evidence files are stored in the database, so uploads survive on Vercel. The laptop still keeps a copy under `storage\uploads`.

To reset the demo data, run `npm run seed` again. It wipes and re-creates every record.

> npm 11+/12 blocks dependency install scripts by default. `package.json` already approves the
> four that Prisma and esbuild need (`allowScripts`), so `npm install` works unattended.

## 2. Demo accounts (no passwords)

Open http://localhost:3000. Pick any account under **Demo sign-in**, or switch role at any time with the switcher in the top bar. Learners can also sign in with a one-time code; in demo mode the code is shown on screen.

| Role | Account | What to show |
|---|---|---|
| Learner (candidate) | **Thando Ngcobo**, SACQSP candidate QS, Giyani | BUILD Passport, pending/revision entries, add entry with photo, consent + CBE BNL, PoE PDF with QR |
| Student (WIL) | **Lerato Mokoena**, TUT Civil Eng. | WIL logbook (P1/P2), TUT sharing |
| Learner (trade) | **Sipho K.**, bricklaying, Giyani | Official **cidb Learner Site Logbook** rubric evaluations, Form A4 |
| Learner (trade) | **Ayanda**, electrician (QCTO) | Trade logbook |
| New learner | **Kamogelo Phiri** | Just registered, eligibility pending, not placed |
| Mentor | **Pieter van Wyk PrQS** | Sign-off queue → approve / request changes / reject (sealed) |
| Site supervisor | **Themba Nkosi** (Master Bricklayer) | Site Logbook evaluation (SR, S1–S5, rated 1–4), Form A4 signing |
| Mentor (fails rule) | **Ayabonga Gqeba**, 2 yrs | Triggers the PG 1a "3+ years' experience" warning |
| Contractor | **Sibusiso Dlamini**, Ubuntu Build & Civils | BUILD compliance, CSDG, Form A3 overdue (Tshwane), A5 (eThekwini), vacancies with live audience, bulk upload |
| Contractor | **Kgabo Ramaphoko**, Lebowa Electrical | Other contractor's view (RBAC) |
| Partner | **Lindiwe Zulu**, SACQSP | Only learners who consented; verified PoE |
| Partner | **Dr Refilwe Molefe**, TUT WIL office | WIL students who consented |
| cidb admin | **Naledi Khumalo** | National dashboard + filters, BUILD compliance across contracts (Mthatha has no Form A2), CBE BNL integration log, hash-chained audit trail |

Self-registration lives at `/register`, and assisted registration at `/register?assisted=1` (as a mentor or contractor). Public verification is at `/verify/<code>` (codes are printed on the PoE and shown with each sign-off). The API docs are at `/docs/api`.

## 3. Requirements checklist (all "Should" items)

| ID | Requirement | Where |
|---|---|---|
| REG-1 | Self-register as learner / student / candidate | `/register` step 1 (3 types, own templates) |
| REG-2 | Quick, low-literacy mobile registration | 4 short steps, big buttons, OTP instead of passwords, on-screen timer; time saved on the profile |
| REG-3 | Phone **or** email, verified | `/api/auth/otp` + OTP check (demo code shown); passwordless sign-in |
| REG-4 | Consent captured at registration (POPIA) | Step 4: every partner **off** by default, one receipt (`CR-xxxx`) per choice |
| LOG-1 | Capture logbook entries on mobile | `/logbook/new`: outcome cards, hours stepper, camera evidence (compressed on device) |
| LOG-2 | Entries mapped to the right template | 5 templates (cidb Building site logbook, TUT WIL, ECSA, SACQSP APC, QCTO electrician); outcome validated server-side |
| LOG-3 | Mentor sign-off | `/mentor` queue → `/mentor/entries/[id]`: approve / request changes / reject, with comment |
| LOG-4 | Who / when / what recorded, tamper-evident | SHA-256 seal over entry + evidence hashes + mentor + decision + time; `SO-XXXX-XXXX-XXXX` verifiable at `/verify/…` |
| LOG-5 | Verified Portfolio of Evidence export | `/me` → PoE PDF (QR + seals) and JSON; `POE-…` verify code |
| JOB-1 | Contractor posts vacancies | `/contractor/vacancies/new` |
| JOB-2 | Targeting rules | Discipline / level / province / learner type, with a **live audience count** (counts only) |
| JOB-3 | Learners see only matching vacancies | `/jobs` with "why you see this"; non-matching ones hidden |
| DASH-1 | Registrations, placements and completions with filters | `/admin`: province, gender, learner type, discipline, urban/rural; CSV export |
| DASH-2 | BUILD compliance per contract | `/admin/build`, `/contractor`, `/projects/[id]`: CSDG = St × Pf, Table 3 notional costs, 33% employed cap, 9 PG 1a checks |
| INT-1 | Push to CBE BNL | On consent and on every approved sign-off → mock BNL API (`x-api-key`), data-minimised payload; withdrawal sends DELETE; log at `/admin/integration` |
| INT-2 | Learner sees and controls sharing | `/consent`: what each partner gets, dates, receipts, give / withdraw any time, BNL sync history |
| SEC-1 | Role-based access | Checked in every page and API route (`lib/access.ts`); contractors never see evidence files; partners only see consented learners |
| SEC-2 | POPIA data minimisation | SA ID never stored (HMAC hash + masked copy only); BNL payload has no name/ID/contacts; "data we hold" + JSON export at `/me` |
| SEC-3 | Consent records | Consent table with receipt numbers, given/withdrawn timestamps, audit rows |
| SEC-4 | Audit trail | Hash-chained `AuditLog` (each row hashes the previous one); `/admin/audit` re-verifies the whole chain |

**"May" items also implemented:** REG-5 (cidb eligibility check: Luhn + date + one-person-once), REG-6 (assisted registration and bulk upload with the official PersonUpload template), LOG-6 (cidb site-logbook rubric), LOG-7 (offline capture + idempotent sync), JOB-5 (contractor sees a learner only after they express interest), DASH-5 (partner dashboards limited by consent), low-data **Lite mode** and **large text**, a PWA service worker, and OpenAPI docs.

## 4. Aligned with the official cidb documents (briefing pack, 27 Nov 2026)

* **Standard for Developing Skills through Infrastructure Contracts (GG 54575, 24 Apr 2026)**
  * CSDG = St × Pf. Pf is 0.25% for CE/EB/EP/ME/SW, 0.5% for GB and 2% of fees for PS.
  * Table 3 notional monthly costs for Methods 1–4, employed and unemployed.
  * The 33% employed cap.
  * A person is counted once.
  * The Giyani project reproduces the Standard's worked example (R65.7m GB → R328 500).
* **Practice Guideline 1a/1b (Sept 2026)**
  * Form A2 within 30 days of award.
  * Form A3 at intervals of at most 3 months.
  * Form A5 within 30 days of completion.
  * At most 4 artisan learners per supervisor, and supervisors need 3+ years' experience.
  * At least 60% public TVET learners under Method 2.
  * Beneficiaries must be registered with the cidb.
* **Form A2:** printable, pre-filled Baseline Training Plan (`/forms/a2/[projectId]`). It has Sections A–C, class-of-works designations and method rows.
* **Forms A3 / A5:** generated `.xlsx` workbooks with the official column structure: ethnic group, gender, disability, supporting-documents Yes/No/N/A. The supporting-documents checklist can be edited per learner on the project page.
* **Form A4 Supervisor Agreement:** both parties e-sign from their own accounts, using the official responsibility lists verbatim.
* **cidb Learner Site Logbook (Building):** rubric sections SR and S1–S5, rated 1–4 ("Not even close" … "We are there") with frequency and comments. The supervisor signs and the learner counter-signs.
* **PersonUpload_TemplateV1.xlsx:** all 41 columns and drop-down lists, including 252 municipalities, used for bulk import. A pre-filled sample can be downloaded.
* The blank official forms can be downloaded at `/forms`.

## 5. Architecture

```
Next.js 16 App Router (TypeScript, React 19, Tailwind CSS 4)
 ├─ src/app/(app)/…      role pages (server components; auth checked per page)
 ├─ src/app/api/…        REST JSON route handlers (auth + RBAC per route, wrapped by handle())
 ├─ src/lib/…            domain logic: csdg, compliance (PG 1a), matching, signoff seal,
 │                       audit hash chain, consent, bnl + bnl-mock, poe (pdf-lib + QR),
 │                       forms-xlsx (exceljs), person-import, said (SA ID check), access (RBAC)
 ├─ prisma/schema.prisma 21 models; SQLite for the demo, PostgreSQL-ready (change provider + URL)
 ├─ prisma/seed/          reference upserts, then guarded demo personas
 └─ storage/uploads/     evidence files, served only through /api/evidence/[id] after an RBAC check
```

* **Auth:** passwordless OTP. Sessions use an HMAC-signed httpOnly cookie (`cidb_lms_session`). OTP codes are stored as HMACs, with a limit of five issues and five guesses. `/` is registration and sign-in. `/demo` is the sample walkthrough and can be closed with `DEMO_ENABLED=false`. Set `DEMO_MODE=false` on Vercel: that refuses the example `SESSION_SECRET` and marks the session cookie `Secure`. `COOKIE_SECURE` overrides the cookie flag.
* **Integration:** `BNL_API_URL` empty means the built-in mock at `/api/mock/bnl/v1` is used. Point it at the cidb-supplied mock and the payload schema (`cidb-lms.bnl.learner.v1`) stays the same.
* **Low-data:** no web fonts or external assets. Photos are compressed on the phone (max 1280 px), Lite mode stops thumbnail downloads, and entries made offline are queued in the browser and synced idempotently (`clientRef`).
* **Security headers:** `Content-Security-Policy`, `X-Frame-Options: SAMEORIGIN`, `nosniff`, a strict referrer policy and `Permissions-Policy` (camera and geolocation for this site only). `/api/*` routes require a session except health, OpenAPI, auth, public verify, and the BNL mock (which checks `x-api-key`).

**Deviation from the brief:** evidence is stored in `storage/uploads`, not `public/uploads`. Next.js does not serve files added to `public/` after the build. Also, POPIA requires evidence to be access-controlled, so it is only reachable through the authorised `/api/evidence/[id]` route.

## 6. Third-party components

Everything listed is open source, installed from npm and runs locally:

* Next.js, React, Tailwind CSS
* Prisma ORM with SQLite
* pdf-lib (PoE PDF)
* qrcode
* exceljs (Forms A3/A5, PersonUpload)
* lucide-react (icons)
* tsx (seed runner)

No AI services, analytics or cloud APIs are used at runtime.

## 7. Scripts

| Script | Does |
|---|---|
| `npm run dev` | Dev server on :3000 |
| `npm run build` / `npm start` | Production build / server |
| `npm run seed` | Wipe and reload sample data |
| `npm run reseed:live` | Guarded dry run / reseed of the hosted demo database (see Host on Vercel) |
| `npm run setup` | .env + prisma generate + db push + seed |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:reset` | Force-reset the schema, then seed |
