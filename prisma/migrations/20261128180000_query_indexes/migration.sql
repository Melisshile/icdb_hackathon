-- Hot-path indexes for mentor queues, vacancy match, consent, and audit lookup.
CREATE INDEX "LogbookEntry_learnerId_status_idx" ON "LogbookEntry"("learnerId", "status");
CREATE INDEX "LogbookEntry_mentorId_status_idx" ON "LogbookEntry"("mentorId", "status");
CREATE INDEX "Placement_projectId_idx" ON "Placement"("projectId");
CREATE INDEX "SignOff_entryId_idx" ON "SignOff"("entryId");
CREATE INDEX "Vacancy_province_discipline_status_idx" ON "Vacancy"("province", "discipline", "status");
CREATE INDEX "Consent_userId_withdrawnAt_idx" ON "Consent"("userId", "withdrawnAt");
CREATE INDEX "IntegrationEvent_userId_createdAt_idx" ON "IntegrationEvent"("userId", "createdAt");
CREATE INDEX "Notification_userId_read_idx" ON "Notification"("userId", "read");
CREATE INDEX "OtpChallenge_contact_createdAt_idx" ON "OtpChallenge"("contact", "createdAt");
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
