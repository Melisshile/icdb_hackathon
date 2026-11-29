# cidb reply of 29 Nov 2026: official logbooks

From: Pranveer Harriparsadh (Manager Skills Development, cidb), 29 Nov 2026 11:08 SAST, thread "RE: CIDB LMS Hackathon".
He sent logbooks and said Kholofelo Masemola and Teboho Mosakoa will answer the rest of our 28 Nov questions.
For professional registration details, cidb points us to the professional bodies' websites.

No API, sandbox, credentials, data pack or branding came with this reply. The CBE BNL integration still uses the
built-in mock at `/api/mock/bnl/v1`. Leave `BNL_API_URL` empty until cidb sends the official mock.

## Attachments and where they are used

| Attachment | What it is | In the app |
|---|---|---|
| Logbook for 67043 National N Diploma Engineering Studies.Civil Engineering.pdf | Statement of Work Experience / Logbook, SAQA 90674, programme 67043, NQF 6, 360 credits. Work activities WA001-WA0143, supporting evidence SE0101-SE0115, at least 10 work activities in the specialisation. | `src/lib/official-logbooks.ts` (`NDIP_CIVIL*`), template `t-ndip-civ` / `NDIP-CIV-67043` |
| SACQSP_-_Employer_Letter_of_Undertaking.pdf | Letter of Undertaking, supervisor and candidate duties, Areas of Workplace Skill / Experience 1.0-7.0 with benchmark shares | `SACQSP_AREAS`, `SACQSP_RULES`; template `t-sacqsp` now uses the 7 official areas (Q1-Q7) |
| Guidelines for Prof Reg of Civil Engineers ET 101 3rd Ed March 2003.pdf | SAICE / ECSA guidance: training records AC7, AC8, A2.1, A2.2, A4.1/2; three-year minimum training | `ECSA_ET101_RECORDS` |
| Engineering Professional Registration.pdf | ECSA Board Notice 80 of 2013 (Gazette 36443): application forms for every category | `REGISTRATION_CHECKLISTS["ECSA-CET-TE"]` (B-series forms for Professional Engineering Technologist) |

## Rules that are official versus Team MHILE choices

Official, from the documents:
- N Diploma: the WA and SE codes and their wording, at least 10 work activities, each item dated and signed.
- SACQSP: area benchmark shares (5, 10, 15, 20, 35, 10 and 5%), at least 1,800 h in South Africa, at least 100 h of taking off (4.4),
  diary countersigned weekly, logbook monthly and submitted quarterly, interim report at 18-24 months, final at 36-60 months,
  PrQS supervisor (MRICS only outside SA), no direct relatives, recommended maximum of 5 candidates per supervisor.
- ECSA Technologist pack: B1.1/B1.2, B1.3, B2.1 per period, B2.2, B2.3, B18 if applicable, B4, B5; three years of approved experience, at least one in a position of responsibility.

Team MHILE choices, not in the documents:
- Grouping each WA code under one of the seven specialisations.
- Hour targets: N Diploma 960 h (WA 720, SE 240), SACQSP 2,400 h split by the official shares.
  The N Diploma logbook counts signed activities, not hours.
- Routing: a Civil Engineering learner or student at level "TVET N4-N6" gets the N Diploma logbook.

## After pulling these changes
Run `npm run seed:reference` (or `npm run db:reset` on the laptop demo) so the templates in the database are updated.
Existing SACQSP entries keep their Q codes; Q1-Q7 now mean the official areas.
