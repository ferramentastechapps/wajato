-- Add separate daily counters and limits for campaigns (disparo) and warmup (aquecimento)
ALTER TABLE "WhatsAppInstance"
  ADD COLUMN IF NOT EXISTS "campaignDailyMsgCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "warmupDailyMsgCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "campaignDailyLimit" INTEGER NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS "warmupDailyLimit" INTEGER NOT NULL DEFAULT 100;
