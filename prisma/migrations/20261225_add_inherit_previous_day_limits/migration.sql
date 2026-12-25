-- Add option per chip to initialize daily campaign/warmup limits from previous day sent counts
ALTER TABLE "WhatsAppInstance"
  ADD COLUMN IF NOT EXISTS "inheritPreviousDayLimits" BOOLEAN NOT NULL DEFAULT false;
