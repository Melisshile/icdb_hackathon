-- cidb Register of Contractors verification (iTender API, 30 Nov 2026)
ALTER TABLE "Contractor" ADD COLUMN "registerId" TEXT;
ALTER TABLE "Contractor" ADD COLUMN "registerStatus" TEXT;
ALTER TABLE "Contractor" ADD COLUMN "registerDesignation" TEXT;
ALTER TABLE "Contractor" ADD COLUMN "registerGrades" TEXT;
ALTER TABLE "Contractor" ADD COLUMN "potentiallyEmerging" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Contractor" ADD COLUMN "bbbeeStatus" TEXT;
ALTER TABLE "Contractor" ADD COLUMN "registerRenewalDue" TIMESTAMP(3);
ALTER TABLE "Contractor" ADD COLUMN "registerCheckedAt" TIMESTAMP(3);
ALTER TABLE "Contractor" ADD COLUMN "registerSource" TEXT;
CREATE UNIQUE INDEX "Contractor_registerId_key" ON "Contractor"("registerId");
