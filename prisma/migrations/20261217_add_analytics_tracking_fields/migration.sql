-- Migration: add_analytics_tracking_fields
-- Adiciona campos para rastrear chip (instância) e variação da Saudação Base (gancho) no MessageLog

ALTER TABLE "MessageLog"
  ADD COLUMN IF NOT EXISTS "instanceName" TEXT,
  ADD COLUMN IF NOT EXISTS "hookInstanceName" TEXT,
  ADD COLUMN IF NOT EXISTS "hookVariantIndex" INTEGER,
  ADD COLUMN IF NOT EXISTS "hookVariantText" TEXT;

CREATE INDEX IF NOT EXISTS "MessageLog_instanceName_idx" ON "MessageLog"("instanceName");
CREATE INDEX IF NOT EXISTS "MessageLog_hookInstanceName_idx" ON "MessageLog"("hookInstanceName");
CREATE INDEX IF NOT EXISTS "MessageLog_sentAt_idx" ON "MessageLog"("sentAt");
CREATE INDEX IF NOT EXISTS "MessageLog_hookSentAt_idx" ON "MessageLog"("hookSentAt");
