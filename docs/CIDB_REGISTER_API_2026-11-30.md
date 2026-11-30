# cidb Register of Contractors API (iTender), received 30 Nov 2026

From Teboho Mosakoa (Applications Developer, cidb), 30 Nov 2026 09:34 SAST, thread "Re: CIDB LMS Hackathon":
"I have built an Api to provide access to contractors. I also provided model definitions."
Attachments: ContractorModel.cs, ContractorGradeModel.cs, AddressModel.cs, BankModel.cs (namespace iTender.Domain.Models).

Base URL: the value of `CIDB_REGISTER_API_URL` (Azure West US 3). The host stays in Vercel only. The contractors list has no key.

## What the API does (probed 30 Nov 2026)
| Call | Result |
|---|---|
| `GET /api/contractors?pageNumber=N&pageSize=S` | Paged envelope `{ items, totalCount, pageNumber, pageSize, totalPages, hasNextPage, hasPreviousPage }`; totalCount 5000. pageSize 50 works, 100 timed out. The envelope always echoes 1/10. |
| `GET /api/contractors?crsNumber=CRS` | Same envelope filtered to the CRS. Other filters (name, province, grade) are ignored. |
| `GET /api/contractors/{id}` | One ContractorModel |
| `/swagger/index.html` | HTTP Basic auth (we have no credentials) |
No auth on `/api/contractors`. Responses take 2-8 s. E-mail, phone and bank account numbers in the data are masked test values.

## How the LMS uses it
- `src/lib/integrations/cidb-register.ts` holds the typed models (from the .cs files) and the client: timeout, retry on 5xx/429/network errors, a 15-minute cache, and an exact CRS match.
  When the API is not configured or cannot be reached, it falls back to a bundled 10-row sample (`fixtures/cidb-contractors.json`, already minimised).
- `toSummary()` is the only shape that leaves the client. Banking details, contact people, e-mail, phone, street address and financials are dropped (POPIA s10, data minimisation).
- `src/lib/cidb-verify.ts` and `POST /api/integration/cidb/verify` check an LMS contractor's CRS and store the register status, designation, grades, PE flag, B-BBEE level and renewal date on `Contractor`.
  Each check writes an IntegrationEvent (system `CIDB_RCD`) and an audit entry. A sample-data match is labelled DEMO and never counts as verified.
- `GET /api/integration/cidb/contractors` is a lookup for ADMIN, CONTRACTOR and PARTNER users, rate-limited to 30 per minute.
- UI: the Admin > Integration page has a CRS lookup and a "Check register" button for each contractor. The Contractor home page has a "Check my cidb registration" button.
- Prisma migration `20261130120000_cidb_register` adds nullable register columns to `Contractor`.

## Configuration
`CIDB_REGISTER_API_URL` (empty = offline sample), `CIDB_REGISTER_MODE=mock`, `CIDB_REGISTER_TIMEOUT_MS`, `CIDB_REGISTER_RETRIES`, `CIDB_REGISTER_CACHE_SECONDS`.
If cidb issues Basic credentials, set `CIDB_REGISTER_USER` and `CIDB_REGISTER_PASSWORD`, and only in .env or Vercel.

## Open questions for cidb
1. Are there credentials for Swagger, and is the API meant to stay unauthenticated?
2. Which filters are supported besides crsNumber (name, province, class of works, grade)?
3. Is there a Register of Projects endpoint (for BUILD contract numbers) and a CBE BNL mock?
4. Can the LMS keep register facts (grade, status) for contractors who use the LMS, and for how long?
