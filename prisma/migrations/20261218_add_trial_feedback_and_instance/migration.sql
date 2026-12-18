-- Migration: add_trial_feedback_and_instance
-- Armazena o chip (instância WhatsApp) que gerou o teste e a data de envio do feedback pós-teste

ALTER TABLE "Subscription"
  ADD COLUMN IF NOT EXISTS "feedbackSentAt" TIMESTAMP(6),
  ADD COLUMN IF NOT EXISTS "trialInstanceName" TEXT;

CREATE INDEX IF NOT EXISTS "Subscription_status_expiresAt_feedbackSentAt_idx"
  ON "Subscription"("status", "expiresAt", "feedbackSentAt");
