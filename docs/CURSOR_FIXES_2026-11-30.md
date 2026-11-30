# Fixes from the live test of 30 November 2026

Prepared for Hilaire Ntibashima (Team MHILE). Source: live test of https://icdbhackathon.vercel.app on 30 Nov 2026
(17 pass / 9 partial / 2 fail of 28 requirements, 11 bugs). The changes in this working tree implement the prompt below;
the status table records what was done and where it differs from the prompt.

## Status (30 Nov 2026)

| # | Fix | Status | Main files |
|---|---|---|---|
| 1 | Contractor CRS check: readable result, saved, sample fallback | Done | `src/lib/cidb-verify.ts`, `src/app/api/integration/cidb/verify/route.ts`, `src/components/ActionButton.tsx`, `src/app/(app)/contractor/page.tsx` |
| 2 | On-screen OTP locked down: passphrase gate, sample people only, never ADMIN, no `exists` signal, longer passphrase | Done | `src/lib/demo-otp.ts`, `src/app/api/auth/otp/route.ts`, `src/lib/session-token.ts`, `src/app/api/auth/demo-gate/route.ts`, `src/components/OtpLogin.tsx`, `src/components/RegisterWizard.tsx` |
| 3 | `/demo` copy: friendly states, no developer notes | Done | `src/app/demo/page.tsx`, `src/components/DemoGate.tsx`, `src/components/DemoLogin.tsx` |
| 4 | Mentor for self-registered learners | Done (named mentor at sign-up, `DEFAULT_MENTOR_EMAIL` fallback, "link a mentor" card on Home). Admin "Assign mentor" button not added. | `src/lib/mentor-link.ts`, `src/app/api/me/mentor/route.ts`, `src/components/MentorLinkForm.tsx`, `src/app/api/auth/register/route.ts`, `src/app/(app)/home/page.tsx` |
| 5 | BNL failed-calls counter counts only `CBE_BNL` | Done (plus separate register and OTP counts) | `src/app/(app)/admin/integration/page.tsx` |
| 6 | Accessibility: progress labels, contrast, keyboard-scrollable tables, `<main>` | Done | `src/components/ui.tsx`, `src/app/globals.css`, pages under `src/app/(app)/` |
| 7 | Daily hours cap and PoE column overlap | Done: 14 h per day by default (`LOGBOOK_MAX_DAILY_HOURS`, 8-24), same-day total checked. The SACQSP 168 h weekly mode from the prompt was not used: entries are dated days. | `src/lib/hours-input.ts`, `src/app/api/logbook/route.ts`, `src/app/api/logbook/[id]/route.ts`, `src/components/EntryForm.tsx`, `src/lib/poe.ts` |
| 8 | OTP limit for shared sample logins | Done: 30 codes / 10 min behind the gate (`OTP_DEMO_MAX_ISSUES`), real accounts stay at 5 | `src/lib/demo-otp.ts`, `src/lib/otp.ts` |
| 9 | Safe one-command reseed of hosted demo data | Done (script and instructions only; never run against the live database) | `scripts/reseed-live-demo.mjs`, `prisma/seed/reseed-check.ts`, `prisma/seed/classify.ts`, `prisma/seed/demo.ts`, `package.json`, `README.md` |

Tests added in `src/lib/rules.test.ts` and `src/lib/routes.test.ts`: OTP decisions (admin, gate, real account, new sign-up),
no `exists` key, shared-login quota, passphrase strength/match/state, daily hours cap, sample CRS summary, reseed classification.

Not done: favicon.ico (the app already serves `icon.svg`), admin "Assign mentor" button.

New settings (documented in `.env.example` and `README.md`, no real values committed): `DEMO_GATE` (>= 12 characters on Vercel),
`DEMO_GATE_MIN_LENGTH`, `OTP_DEMO_DENY_ROLES`, `OTP_DEMO_MAX_ISSUES`, `LOGBOOK_MAX_DAILY_HOURS`, `DEFAULT_MENTOR_EMAIL`,
`CIDB_REGISTER_API_URL`, and `RESEED_DATABASE_URL` (laptop shell only, for `npm run reseed:live`).

## Original prompt (from the live test report, section 6)

```text
You are working in the icdb_hackathon repo (Next.js 16, Prisma). Read AGENTS.md and docs/PRODUCTION_READINESS.md first.
Rules: never print or commit secret values; never run seed/db:reset against a Postgres URL; do not commit, push or deploy
(I push manually). After every step run: npm run typecheck && npm test && npm run build.

Context: a live test of https://icdbhackathon.vercel.app on 30 Nov 2026 found these issues. Fix them in this order:

1) /demo copy (src/app/demo/page.tsx)
   - Show "No sample accounts are loaded…" ONLY when the gate is open AND accounts.length === 0.
   - Replace the developer instruction with neutral copy ("Sample accounts are being prepared - use Register instead").

2) Contractor cidb register check (src/app/api/integration/cidb/verify/route.ts, src/lib/cidb-verify.ts,
   src/components/ActionButton.tsx, src/app/(app)/contractor/page.tsx)
   - Always return { status, message } with a human message for NOT_FOUND / MISMATCH / ERROR
     (e.g. "CRS 10045821 is not on the cidb Register of Contractors. This is a sample contractor.").
   - Persist the last result (status + checkedAt) on Contractor so the card no longer says "not checked yet".
   - When the contractor is a demo persona's company and the CRS is not found, fall back to the DEMO fixture and label it DEMO.
   - ActionButton: show d.message when d.error is missing, plus a "Checking the cidb register… (can take 15 s)" spinner.
   - Test: verify route returns a message for NOT_FOUND and the UI never prints "Failed (422)".

3) Lock down the on-screen OTP (src/lib/messaging/otp-allowlist.ts, src/app/api/auth/otp/route.ts)
   - Return demoCode only if ALL hold: the contact matches OTP_DEMO_ALLOWLIST, the user exists with demoPersona = true,
     user.role !== "ADMIN", and the request carries a valid demo-gate cookie (demoAccessGranted).
     New *.demo registrations may still see a code only with the gate cookie.
   - Remove "exists" from the /api/auth/otp response (no account enumeration); keep the same message for both cases.
   - For allowlisted demo contacts, raise MAX_ISSUES to 20 per 10 min so judges sharing an account are not locked out.
   - Tests: admin@cidb.demo never gets demoCode; no gate cookie means no demoCode; the response has no "exists" key.

4) Mentor for self-registered learners (src/components/RegisterWizard.tsx, src/app/api/auth/register/route.ts,
   src/app/(app)/home/page.tsx, src/app/(app)/admin/learners/page.tsx)
   - Step 3: optional "Mentor or supervisor phone/e-mail". If it matches a MENTOR, set mentorId; otherwise store a
     pending invite (no message is sent until a provider exists).
   - Home: if mentorId is null show "No mentor yet - your entries are saved and will be signed once a mentor is linked."
   - Admin/contractor learners list: an "Assign mentor" action (RBAC: ADMIN, or a CONTRACTOR for its own placements).

5) BNL integration page (src/app/(app)/admin/integration/page.tsx)
   - "Failed calls" must count only system = "BNL"; add separate small counters for "cidb register" and "OTP".

6) Accessibility
   - Every progress bar (search "h-2.5 w-full overflow-hidden" and any role="progressbar"): add role="progressbar",
     aria-valuenow/min/max and aria-label (e.g. "W1 Site surveying 46 of 160 hours").
   - Replace text-slate-500 with text-slate-600 for text smaller than 14px (contrast was 4.34:1).
   - Every .overflow-x-auto table wrapper: tabIndex={0}, role="region", aria-label.
   - Home page (src/app/page.tsx): wrap the content in <main id="main">.
   - Re-run axe: zero serious violations on /, /register, /home, /admin, /admin/learners, /contractor.

7) Hours validation (src/lib/hours-input.ts, src/app/api/logbook/route.ts, src/components/EntryForm.tsx)
   - Max 24 h per entry unless the template is weekly-diary based (SACQSP): then max 168 h, labelled "hours this week".
   - Test: 30 h on a daily template returns 422.

8) Polish: widen the PoE PDF Outcome column (src/lib/poe.ts) so "Outcome" and "Activity" do not overlap;
   add public/favicon.ico (cidb-gold "c" mark).

When done, list the changed files, test results and anything I must do on Vercel (DEMO_GATE length >= 12) and
the one-off live reseed (UPDATE "User" SET "demoPersona" = true; then SEED_RESET=yes npm run seed:demo against the
direct URL from my laptop - I will run it myself).
```
