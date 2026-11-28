# BUILD Passport (cidb LMS) - Production Readiness Brief for Cursor

**Project:** cidb Learner Management System - "BUILD Passport"
**Team:** Team MHILE, Tshwane University of Technology - Hilaire Ntibashima (Team Leader) and Michael Sibanyoni
**Event:** cidb LMS Innovation Hackathon, National Construction Summit, Emperors Palace, 1-2 December 2026
**Written:** 28 November 2026, against local HEAD `da1839b` (same as `origin/main`) and the live site https://icdbhackathon.vercel.app
**Audience:** Cursor (agent) and the team. Read this whole file before changing code. Also read `AGENTS.md`: this is Next.js 16, so check `node_modules/next/dist/docs/` before using any Next.js API.

> Ground rules for the agent
> - Never print, log or commit secret values. Refer to env vars by **name** only.
> - Never run `npm run seed`, `npm run db:reset` or `prisma db push --force-reset` against a Postgres URL. The seed wipes every table.
> - Do not commit, push or deploy unless the user asks. The user pushes manually.
> - Keep one change per commit-sized step; run `npm run typecheck && npm test && npm run build` after each step.

---

## 0. Where the project stands today (verified 28 Nov 2026)

| Check | Result |
|---|---|
| `npm run typecheck` | Passes (PC and clean clone) |
| `npx prisma validate` | **Fails with the PC's current `.env`** (duplicate `DATABASE_URL`: SQLite first, Postgres later). Passes with `DATABASE_URL=file:./dev.db`. |
| `npm test` (14 tests) | 14/14 on a clean clone with a seeded SQLite DB. 13/14 on the PC: the route test calls the real `OTP_WEBHOOK_URL` from `.env`, gets a non-2xx, returns 503. |
| `next build` (SQLite) | Passes (clean clone) |
| `npm run seed` (SQLite) | Works and is re-runnable (wipe + recreate: 37 users, 9 partners, 129 evidence, 709 audit rows). **Crashes on the PC** unless `DATABASE_URL_POOLED` is also overridden (see P0-3). |
| Live `/api/health` | 200, `db: connected` (Vercel, region iad1 / US East) |
| Live DB content | **Empty.** Home page shows 0 learners / 0 hours / 0 contracts; register step lists **no partners or institutions**; BNL mock has none of the seeded learner numbers. Migrations ran, seed never ran. |
| Live `/demo` | 404 (closed: `DEMO_GATE` not set or `DEMO_ENABLED=false`) |
| Live OTP (`POST /api/auth/otp`) | **503** - "The code could not be sent" / provider not connected. Real registration and sign-in are impossible on the live site. |
| Live BNL mock | Accepts the public default key `demo-bnl-key` (`BNL_API_KEY` not set on Vercel), so anyone can POST/DELETE mock records. |

---

## 1. P0 - fix before the 1 December demo

Each item: **files**, **change**, **acceptance criteria (AC)**.

### P0-1 Make the live site usable for judges
- **Vercel env (dashboard, not code):** set `DEMO_MODE=false`, `DEMO_ENABLED=true`, `DEMO_GATE=<room passphrase>`, a unique `SESSION_SECRET`, `BNL_API_KEY=<random>`, and either a working `OTP_WEBHOOK_URL` + `OTP_WEBHOOK_SECRET` or (for the summit only) a temporary demo OTP path (see P0-2).
- **Seed reference data on live** without wiping: see P0-4. Then load demo personas once, from the PC, with the direct (non-pooled) URL and `SEED_RESET=yes`, exactly as in README "Host on Vercel and Prisma Postgres", **only while there are no real registrations**.
- **AC:** live home shows non-zero counts; `/demo` asks for the passphrase and then lists 13+ personas; `/register` step 4 lists CBE BNL, ECSA, SACPCMP, SACQSP, TUT, TVET, CETA; `GET /api/mock/bnl/v1/learners/LMS-2026-00002` with the old default key returns 401.

### P0-2 OTP delivery that works on the day
- **Files:** `src/app/api/auth/otp/route.ts`, `src/lib/session-token.ts` (`revealOtpCode`), `src/lib/otp.ts`.
- **Changes:**
  1. Issue the OTP row **after** delivery succeeds (or mark it void on failure) so failed sends do not consume the 5-per-10-min quota.
  2. Add an explicit, time-boxed `OTP_DEMO_ALLOWLIST` (env, comma-separated `*.demo` emails/phones) that may show the code on screen even on Vercel, so judges can register live if the SMS/email provider is down. Real contacts never see the code.
  3. Add a provider adapter `src/lib/messaging/` with `sendOtp({to, kind, code})` and implementations: `webhook` (current n8n), `smtp` (uses `SMTP_HOST/PORT/USER/PASS`), `twilio` (`TWILIO_ACCOUNT_SID/AUTH_TOKEN/PHONE_NUMBER`), selected by `SMS_PROVIDER` / `EMAIL_PROVIDER`. Today those vars are read **only** to hide the code - nothing sends with them.
  4. Log provider failures (status code only, never the code or contact) to `IntegrationEvent`.
- **AC:** on a Vercel preview with the provider unset, an allow-listed `*.demo` contact can register end-to-end; a real number gets "Code sent" when the provider is configured, and 503 with no OTP row consumed when it is not.

### P0-3 Fix environment/dialect bugs that break local runs
- **Files:** `.env.example`, `src/lib/audit.ts`, `scripts/prepare-prisma.mjs`, `src/lib/db.ts`.
- **Changes:**
  1. `.env.example` (currently locally modified, uncommitted): remove the **duplicate `DATABASE_URL`** (one SQLite near the top and an empty one at the bottom - dotenv keeps the last, so a fresh copy gets an empty URL); `DIRECT_URL` must be a Postgres URL or empty (it is set to the Vercel site URL now); `SMTP_HOST` should be a host such as `smtp.gmail.com` (it is malformed now); remove real-looking values (a phone number in `TWILIO_PHONE_NUMBER`, an address in `SMTP_USER`) - examples must be blank or obviously fake.
  2. `audit.ts` picks SQL dialect from `DATABASE_URL_POOLED || DATABASE_URL`. Use one helper `dbProvider()` in `src/lib/db.ts` that reads the **same** variable Prisma uses (`DATABASE_URL`), and use it everywhere a dialect decision is made.
  3. `prepare-prisma.mjs` keeps the **first** duplicate key; Next.js and Prisma keep the **last**. Make the loader fail loudly on duplicate keys in `.env`.
  4. Make `src/lib/routes.test.ts` hermetic: delete `OTP_WEBHOOK_URL`, `SMS_PROVIDER`, `EMAIL_PROVIDER` at the top of the test and restore after, so tests never call a real webhook.
- **AC:** with the PC's `.env` fixed, `npx prisma validate`, `npm run setup`, `npm run seed`, `npm test` all pass with no overrides; `npm test` makes zero outbound HTTP calls.

### P0-4 Split the seed: reference data vs demo personas
- **Files:** `prisma/seed.ts` -> `prisma/seed/reference.ts`, `prisma/seed/demo.ts`, `prisma/seed/index.ts`; `package.json` scripts.
- **Changes:**
  - `seed:reference` - **idempotent upserts only** (no deletes): 9 partners, 5 logbook templates, municipalities/lookups. Safe to run on production at any time. Run automatically after `prisma migrate deploy` in `scripts/migrate-if-postgres.mjs`.
  - `seed:demo` - current wipe-and-recreate personas, guarded by `SEED_RESET=yes` **and** a check that no non-demo user exists (`demoPersona=false` count must be 0) unless `SEED_FORCE=yes`.
  - Keep `npm run seed` = reference + demo for the laptop.
- **AC:** running `seed:reference` twice on a DB with real users changes no user rows; `seed:demo` refuses when a real registration exists.

### P0-5 Demo-day safety
- Close the BNL mock's default key (P0-1), set `DEMO_GATE`, verify `/admin`, `/api/*` return 401/redirect anonymously (they do today).
- Service worker (`public/sw.js`) caches every navigated page, including signed-in pages, and logout does not clear it. Change to: cache only the public shell and static assets; on logout call `caches.delete` and send `Clear-Site-Data: "cache"` from `/api/auth/logout`.
- **AC:** after logout on a phone, going offline and opening `/me` shows the offline page, not the previous user's data.

### P0-6 Pitch assets (judging: Pitch & feasibility 10%, Integration 20%)
- `docs/ARCHITECTURE.md` (1 page): diagram of LMS <-> CBE BNL (mock), professional bodies, UoTs, cidb registers, consent flow, data minimisation; matches what `/admin/integration` shows.
- A 10-minute demo script that walks the 5 tracks in order on a phone.
- **AC:** every claim in the README "Requirements checklist" can be shown live in under 10 minutes.

---

## 2. Target production architecture

```
Phone (PWA, Lite mode, offline queue)        Laptop browser
        |                                          |
        +------------- HTTPS (CDN, af-south) ------+
                              |
                Next.js 16 App Router (Node runtime)
   pages (RSC) | route handlers /api/v1/* | server actions
        |              |                 |
   Auth (OIDC +   Domain libs        Integration layer (outbox + workers)
   OTP fallback)  (csdg, compliance,  - CBE BNL client (real API, mTLS/OAuth2)
        |          signoff, poe)      - Professional bodies (ECSA, SACPCMP, SACQSP,
        |              |                SACAP, SACLAP, SACPVP) PoE push
   PostgreSQL (SA region, PITR,       - UoT WIL nominations/templates
   RLS-style scoping in code)         - cidb registers (contractor grading, projects)
        |                             - SMS / WhatsApp / email providers
   Object storage (S3-compatible,     Observability: logs, traces, metrics, alerts
   SA region, private, signed URLs)   Jobs: queue (outbox table + cron/worker)
```

Key decisions:
1. **Data residency (POPIA s72):** host DB, storage and compute in South Africa (e.g. Azure South Africa North, AWS af-south-1) or document cross-border safeguards. The current Vercel function runs in iad1 (US East); the Prisma Postgres region is unverified.
2. **Postgres only** in production; keep SQLite only for the offline laptop demo. Remove schema rewriting at build time once the team is ready (use two schema files or Prisma's multi-file schema with a fixed provider per environment).
3. **Evidence files** move from `Evidence.bytes` (in the DB) to object storage with SHA-256 kept in DB, private bucket, short-lived signed URLs served only after the RBAC check in `/api/evidence/[id]`. Add antivirus scanning (ClamAV or provider scan) before an item can be signed off.
4. **Outbox pattern** for every external call (BNL, professional bodies, SMS): write an `OutboxMessage` row in the same transaction as the business change; a worker sends with retries, idempotency keys and dead-lettering; `IntegrationEvent` keeps the log.
5. **API versioning:** expose `/api/v1/*` with the existing OpenAPI document (`src/lib/openapi.ts`) as the contract; generate it from Zod schemas.

---

## 3. Environment variables (names only)

| Name | Purpose | Where |
|---|---|---|
| `DATABASE_URL` | Prisma datasource (pooled in prod) | all |
| `DIRECT_URL` | Direct Postgres URL for migrations | prod/preview |
| `DATABASE_URL_POOLED`, `POSTGRES_URL`, `PRISMA_DATABASE_URL` | Set by Vercel Prisma Postgres; map explicitly to the two above, do not read them in app code | Vercel |
| `SESSION_SECRET` | HMAC for session cookie, OTP hashes, audit chain | all (unique per env) |
| `AUDIT_HMAC_KEY` (new) | Separate key for the audit chain so rotating sessions does not break chain verification | prod |
| `ID_HASH_PEPPER` (new) | Pepper for SA ID HMAC (`src/lib/said.ts`), separate from session secret | prod |
| `DEMO_MODE`, `DEMO_ENABLED`, `DEMO_GATE`, `COOKIE_SECURE` | Demo controls | all |
| `OTP_SHOW_CODE`, `OTP_DEMO_ALLOWLIST` (new) | On-screen OTP for laptop / allow-listed demo contacts only | demo |
| `OTP_WEBHOOK_URL`, `OTP_WEBHOOK_SECRET` | n8n (or other) delivery webhook | optional |
| `SMS_PROVIDER`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | SMS OTP (or swap for a South African aggregator such as Clickatell/BulkSMS) | prod |
| `WHATSAPP_PROVIDER`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` (new) | WhatsApp Business notifications (approved templates) | prod |
| `EMAIL_PROVIDER`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (new) | Transactional email | prod |
| `BNL_API_URL`, `BNL_API_KEY` | CBE BNL (mock now, real later); add `BNL_CLIENT_ID`, `BNL_CLIENT_SECRET`, `BNL_TOKEN_URL` if OAuth2 | all |
| `ECSA_API_URL`, `SACPCMP_API_URL`, `SACQSP_API_URL` (+ keys) (new) | Professional body PoE submission | prod |
| `UOT_WIL_API_URL` (+ key) (new) | University WIL nominations/templates | prod |
| `CIDB_REGISTER_API_URL`, `CIDB_REGISTER_API_KEY` (new) | cidb Register of Contractors / Register of Projects lookups | prod |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` (new) | Staff SSO (cidb Entra ID) | prod |
| `STORAGE_BUCKET`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`, `STORAGE_ENDPOINT` (new) | Evidence storage | prod |
| `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` (new) | Errors / traces | prod |
| `RATE_LIMIT_REDIS_URL` (new) | Rate limiting store | prod |

Add `src/lib/env.ts` that validates all env vars with Zod at boot and refuses to start in production when required ones are missing or still equal to demo values.

---

## 4. Database, migrations and seed strategy

1. **Migrations:** Postgres uses `prisma/migrations` (`20261127120000_init`, `20261127160000_session_epoch`) via `prisma migrate deploy` in the build. Keep that. Every schema change = a new migration created against Postgres (`prisma migrate dev` on a local Postgres in Docker), reviewed in PR.
2. **Indexes:** the schema has 22 models and **no `@@index`**. Add indexes for hot paths: `LogbookEntry(learnerId, status)`, `LogbookEntry(mentorId, status)`, `SignOff(entryId)`, `Consent(userId, partnerId, withdrawnAt)`, `Placement(projectId)`, `Vacancy(province, discipline, status)`, `Notification(userId, readAt)`, `OtpChallenge(contact, createdAt)`, `IntegrationEvent(userId, createdAt)`, `AuditLog(entityType, entityId)`.
3. **Enums:** strings validated in `src/lib/constants.ts` today. Move to Prisma enums on Postgres (or DB CHECK constraints) once SQLite support is dropped.
4. **Seed:** see P0-4 (`seed:reference` idempotent upserts; `seed:demo` guarded). Never seed demo personas into production.
5. **Backups:** daily snapshots + point-in-time recovery; quarterly restore test; documented RPO 24 h / RTO 4 h at minimum.
6. **Retention:** OTP challenges deleted after 24 h; notifications after 12 months; audit log retained per cidb records policy; withdrawn-consent data purged from partners via DELETE calls (already done for BNL mock).

---

## 5. Authentication and sessions

- **Learners:** keep passwordless OTP (phone or email) as primary; add optional WebAuthn passkey after first login for repeat sign-in on low-data phones.
- **Staff (cidb admin, partners, contractors, mentors):** OIDC (cidb Entra ID or Keycloak) with MFA; map to roles in `User.role`. Remove role switching outside demo personas (already restricted).
- **Sessions:** current HMAC cookie (`cidb_lms_session`, 12 h, `sessionEpoch` revocation) is acceptable; add idle timeout (30 min for admin), `__Host-` cookie prefix in production, rotate on privilege change, and server-side session list with "sign out other devices".
- **Rate limiting:** per IP and per contact on `/api/auth/otp`, `/api/auth/otp-login`, `/api/auth/register`, `/api/verify/*` (Redis/Upstash or DB-based token bucket). Today only per-contact limits exist.
- **CSRF:** route handlers accept JSON with `SameSite=Lax` cookies; add an `Origin` check for all non-GET `/api/*` in `src/proxy.ts`.
- **CSP:** remove `'unsafe-inline'` for scripts by using nonces (Next 16 supports nonce via proxy headers).

---

## 6. POPIA compliance checklist

- [ ] Appoint/record the **Information Officer** (cidb: PAIA-POPI@cidb.org.za) and show it in the privacy notice.
- [ ] Privacy notice at registration (s18): purpose, recipients, cross-border transfers, rights, retention, complaints to the Information Regulator.
- [ ] Lawful basis per data item; consent receipts (already `CR-xxxx`) for sharing with each partner; withdrawal propagates to partners (BNL DELETE exists; add professional bodies and UoTs).
- [ ] Special personal information (race/ethnic group, disability, health) used for Forms A3/A5: explicit consent or legal basis under s27; restrict access to cidb/contractor reporting roles; never shown on public verify pages.
- [ ] Children: learners under 18 need a competent person's consent (s35) - add a date-of-birth gate.
- [ ] Data minimisation: SA ID stored only as HMAC + mask (good); move the pepper to `ID_HASH_PEPPER`.
- [ ] Data subject rights: export (exists at `/me`), correction request, deletion request workflow with admin approval and audit row.
- [ ] Operator agreements (s21) with every processor: hosting, SMS/WhatsApp/email providers, n8n.
- [ ] Data residency or s72 safeguards (see section 2).
- [ ] Breach response runbook (s22) with 72-hour notification target.
- [ ] DPIA (PIA) document in `docs/POPIA_PIA.md`.

---

## 7. Integrations - stub today vs real API

| System | Today | Production target | Needed from cidb / partner |
|---|---|---|---|
| **CBE BNL** | Built-in mock `/api/mock/bnl/v1/learners` (`x-api-key`), payload `cidb-lms.bnl.learner.v1`, push on consent and on approved sign-off, DELETE on withdrawal | Real BNL REST API client behind `src/lib/bnl.ts` interface; OAuth2 client-credentials or mTLS; outbox + retry; schema mapping to the official BNL spec | **cidb-supplied mock API URL + spec (promised in the brief)**, sandbox keys, data dictionary, MoU/data-sharing terms |
| **cidb sandbox + sample data** | Own fictional seed | Point `seed:reference`/import at the official data pack | **Sandbox URL, credentials, data pack (promised)** |
| **cidb registers** (Register of Contractors grading, Register of Projects) | Hard-coded sample contractors/projects | Lookup by CRS number / project ID to prefill BUILD contracts and validate grades | API or export access, rate limits |
| **Professional bodies** (ECSA, SACPCMP, SACQSP, SACAP, SACLAP, SACPVP) | Templates for ECSA/SACQSP; partner dashboards limited by consent | PoE submission endpoint per body (INT-3), candidate status callback | Per-body logbook/PoE requirements and submission method |
| **Universities / TVETs** | TUT WIL template; partner dashboard | WIL template import and student nominations (INT-4), placement confirmation | WIL templates from each UoT, nomination file format/API |
| **SETAs (CETA)** | Partner record only | Learnership registration status | Contact + data format |
| **SMS / WhatsApp** | n8n webhook (failing on live) | Provider adapter (P0-2); WhatsApp approved templates for OTP and sign-off reminders | Sender ID / WhatsApp Business account |
| **Email** | none | SMTP/API provider with SPF/DKIM/DMARC on the sending domain | Sending domain decision |
| **Identity / eligibility** (REG-5) | Luhn + date + one-person-once check | Optional Home Affairs/third-party ID verification via cidb | Whether cidb has an approved verification service |

Implement every integration behind an interface in `src/lib/integrations/<system>/` with `mock` and `http` implementations selected by env, contract tests against the OpenAPI spec, and an admin screen row in `/admin/integration`.

---

## 8. Testing

- **Unit:** keep `src/lib/rules.test.ts`; add tests for `csdg.ts`, `compliance.ts`, `poe.ts`, `consent.ts`, `person-import.ts` edge cases.
- **Route/integration:** make `routes.test.ts` hermetic (P0-3); run it against SQLite **and** a Postgres service container in CI.
- **E2E:** Playwright on a 360x740 viewport with network throttled to "Slow 3G": register -> log entry with photo -> mentor sign-off -> PoE PDF + verify QR -> vacancy match -> admin BUILD dashboard -> consent withdraw -> BNL DELETE.
- **Accessibility:** `@axe-core/playwright` on every page; zero serious/critical violations.
- **Security:** `npm audit --omit=dev` gate, OWASP ZAP baseline scan on preview, secret scanning (gitleaks) in CI.
- **Load:** k6 script for 3 000 learners + 1 000 contractors (numbers from the official brief): p95 < 800 ms on API routes.

## 9. CI/CD

Create `.github/workflows/ci.yml`:
1. `npm ci` (Node 24) -> `npm run typecheck` -> lint (add ESLint flat config + `eslint-config-next`) -> `npm test` (SQLite) -> Postgres job (`services: postgres:16`, `prisma migrate deploy`, `seed:reference`, `npm test`) -> `next build` -> Playwright + axe -> gitleaks.
2. Branch protection on `main`; previews per PR on Vercel with a separate preview database.
3. Production deploy only from tagged releases; migrations run once per deploy (not per function).

## 10. Observability

- Structured JSON logs with request ID (set in `src/proxy.ts`), no PII.
- Error tracking (Sentry or OpenTelemetry), uptime check on `/api/health` (add DB latency and migration version).
- Metrics: registrations/day, sign-off turnaround, OTP delivery success rate, BNL push success rate, outbox backlog.
- Alerts: OTP failure rate > 5%, BNL failures > 3 in 10 min, audit-chain verification failure (nightly job runs `verifyAuditChain`).
- Add `src/app/error.tsx`, `src/app/global-error.tsx` and `src/app/not-found.tsx` (none exist).

## 11. Accessibility and inclusivity (10% of score)

- WCAG 2.2 AA: add a skip link in `AppShell.tsx`; visible focus rings; every input labelled; `alt` text on evidence thumbnails (only 1 `alt=` in `src/`); colour contrast check on gold/navy tokens in `globals.css`; `prefers-reduced-motion`.
- **Languages:** UI is English-only. Add `next-intl` (or a small dictionary) and ship at least isiZulu, Sesotho/Sepedi and Afrikaans for registration, logbook entry and consent screens; plain-language consent text (grade 6 reading level).
- Voice notes as evidence (compressed Opus) for low-literacy learners; large-text mode exists - keep it.
- Assisted registration (exists) for learners without phones; USSD/SMS fallback is a P2 idea.

## 12. Low-data / PWA

- Service worker fix (P0-5). Version the cache name from the build ID.
- Home page ships ~190 KB of compressed JS/CSS; target < 120 KB for the landing and registration routes (lazy-load lucide icons, keep pages server-rendered, avoid client components where not needed).
- Offline queue (`OfflineSync.tsx`, `clientRef`) - add background sync and a visible "N entries waiting to upload" badge.
- Images already compressed on device (max 1280 px); add WebP/AVIF output and a 300 KB cap per photo in Lite mode.

## 13. Deployment checklist (production)

- [ ] SA-region hosting decision recorded (POPIA s72)
- [ ] Separate prod / preview / dev databases; PITR on prod
- [ ] All env vars from section 3 set; `src/lib/env.ts` passes; no demo secrets
- [ ] `DEMO_ENABLED=false` in production
- [ ] `prisma migrate deploy` + `seed:reference` run once
- [ ] Object storage bucket private, lifecycle rules, AV scan
- [ ] OTP provider live with sender ID; WhatsApp templates approved
- [ ] BNL real or official mock URL + key configured; contract tests green
- [ ] Rate limiting on auth and verify routes
- [ ] CSP without `unsafe-inline` scripts; HSTS (Vercel already sends it)
- [ ] Error pages, monitoring, alerts, uptime check live
- [ ] Backups restore-tested; runbooks in `docs/runbooks/`
- [ ] Privacy notice, terms, PAIA manual link, operator agreements signed
- [ ] Accessibility audit (axe + manual screen reader pass on Android TalkBack)
- [ ] Load test passed

---

## 14. Step-by-step task list for Cursor

Work top to bottom. Do not start a step until the previous one's AC passes.

| # | Task | Files | Acceptance criteria |
|---|---|---|---|
| 1 | Fix `.env.example` (duplicates, malformed values, remove real-looking values) and add duplicate-key detection to `scripts/prepare-prisma.mjs` | `.env.example`, `scripts/prepare-prisma.mjs` | Fresh clone: `npm install && npm run setup && npm run dev` works with no edits; duplicate key -> clear error |
| 2 | Single dialect helper; fix `audit.ts` | `src/lib/db.ts`, `src/lib/audit.ts` | Seed works on PC with its real `.env`; audit chain verifies on SQLite and Postgres |
| 3 | Hermetic route tests | `src/lib/routes.test.ts` | `npm test` 14/14 on PC; no outbound HTTP |
| 4 | Split seed into reference + demo with guards | `prisma/seed/*`, `package.json`, `scripts/migrate-if-postgres.mjs` | Reference seed idempotent; demo seed refuses with real users present |
| 5 | Messaging adapter + OTP flow fixes + demo allow-list | `src/lib/messaging/*`, `src/app/api/auth/otp/route.ts`, `src/lib/otp.ts`, `src/lib/session-token.ts` | Live registration works for allow-listed demo contacts; failed sends do not burn quota |
| 6 | Service worker privacy fix + logout cache clear | `public/sw.js`, `src/app/api/auth/logout/route.ts`, `src/components/LogoutButton.tsx` | Offline `/me` after logout shows offline page |
| 7 | Error/not-found pages, skip link, alt text, focus styles | `src/app/error.tsx`, `src/app/not-found.tsx`, `src/components/AppShell.tsx`, `EvidenceList.tsx`, `globals.css` | axe: 0 serious/critical on all routes |
| 8 | `src/lib/env.ts` Zod validation | new file, imported in `src/lib/db.ts` | Prod boot fails fast on missing/demo secrets |
| 9 | Indexes migration | `prisma/schema.prisma`, new migration | `prisma migrate diff` clean; EXPLAIN uses indexes on mentor queue and vacancy match |
| 10 | Rate limiting + Origin check | `src/proxy.ts`, `src/lib/rate-limit.ts` | 6th OTP request per IP/min -> 429; cross-origin POST -> 403 |
| 11 | Integration interfaces + outbox | `src/lib/integrations/*`, `prisma/schema.prisma` (`OutboxMessage`), `src/app/api/cron/outbox/route.ts` | BNL push survives a 500 from the mock and retries; `/admin/integration` shows attempts |
| 12 | Evidence to object storage | `src/lib/storage.ts`, `src/app/api/evidence/[id]/route.ts`, migration | New uploads not stored in DB; signed URL valid 60 s; RBAC unchanged |
| 13 | i18n for registration, logbook, consent | `src/i18n/*`, components | Language switcher; isiZulu + one more language complete for those flows |
| 14 | CI workflow + ESLint + Playwright + axe + gitleaks | `.github/workflows/ci.yml`, `eslint.config.mjs`, `e2e/*` | CI green on PR |
| 15 | OIDC for staff, passkeys optional for learners | `src/lib/auth.ts`, new routes | Admin requires SSO+MFA in prod |
| 16 | Observability | `src/instrumentation.ts`, logging helper | Errors visible in tracker; request IDs in logs |
| 17 | POPIA docs + privacy notice page | `docs/POPIA_PIA.md`, `src/app/privacy/page.tsx` | Linked from registration step 4 and footer |
| 18 | Real API integrations when cidb supplies access | `src/lib/integrations/*` | Contract tests pass against the official sandbox |

## 15. Open questions for cidb (see the API request email)

Mock BNL URL/spec and keys; sandbox URL and data pack; professional body and UoT integration contacts; data-sharing/MoU terms; branding assets; whether a hosted public URL is expected or the laptop demo suffices; Wi-Fi and power at Iris Studio; submission format and deadline for the solution architecture summary.
