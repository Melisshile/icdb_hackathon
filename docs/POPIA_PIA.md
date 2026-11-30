# POPIA record for the hackathon build

Team MHILE, Tshwane University of Technology. Team leader: Hilaire Ntibashima. Date: 29 November 2026.

This is the team's record for the site at icdbhackathon.vercel.app. It is not cidb's assessment, and it does not make this site an official cidb production system. cidb remains the responsible party if the BUILD programme later runs on cidb's own hosting.

## What is stored

A registration stores a name, a phone number or email address, a trade, a province, logbook hours, and photos or documents the learner uploads. A South African ID number, if given, is stored only as a one-way code and the last four digits. Gender is stored only when the person chooses it.

Contractor register facts from the cidb iTender API: CRS number, register status, grading designation, grades, potentially-emerging flag, B-BBEE level and renewal date. The API also returns banking details, contact people, e-mail, phone, street address and financials. The LMS drops these before storing, logging or displaying anything (`toSummary` in `src/lib/integrations/cidb-register.ts`).

## Where it is stored

The database is on the project's Vercel and Prisma account. The last check of the live functions was the United States (iad1). `DATA_REGION` is empty, so the application treats the store as outside South Africa.

New evidence stays in that database until `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, and the storage key are set. After that, a new file is written to the private bucket and the database keeps the check code and the object key. The download link is issued only after the existing permission check, and it expires in 60 seconds.

## Cross-border basis

POPIA section 72(1)(b) allows a transfer outside South Africa when the person consents. Registration now requires that consent while `DATA_REGION` is not `af-south-1`. The agreement is written to the audit trail as `CROSS_BORDER_CONSENT` with the basis `POPIA s72(1)(b)` and the region `US`. The privacy notice says the same thing before the person agrees.

This is informed consent. It is not a contract with a foreign operator, and it is not a finding that United States law is equivalent to POPIA. When the database is moved to South Africa, set `DATA_REGION=af-south-1`. The consent question then stops, because the transfer no longer happens.

## Who can see a record

The learner sees their own record. A mentor sees the learners linked to them. A contractor sees learners placed on their contracts. A partner sees a learner only after that learner switches sharing on. Withdrawing sharing is recorded, and the national logbook mock is asked to delete its copy.

## Codes, deletion, and what is still open

A one-time code is not stored in clear, and a successful send does not write the code or the contact into the integration log. A demo address can still show the code on screen. A real phone or inbox counts as proven only after someone enters a code that was actually delivered. That proof row stores the channel, not the code and not the contact.

A correction on My profile is saved immediately. Erase my identity clears the name, contact details, ID code and uploaded files, withdraws sharing, and ends the session. Verified hours stay on the learner number so a contract count is not rewritten. The audit entry for that erasure does not contain the name. A complaint can go to the Information Regulator at inforeg@justice.gov.za.

Still open for a real cohort: the database itself is in the United States until it is moved; a real SMS or email provider must be connected and a code received; evidence leaves the database only after the bucket settings exist.
