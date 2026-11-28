-- OTP delivery failures are logged before a person exists, so the actor is optional.
ALTER TABLE "IntegrationEvent" ALTER COLUMN "userId" DROP NOT NULL;
