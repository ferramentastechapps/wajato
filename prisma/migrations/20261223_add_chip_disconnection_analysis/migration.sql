CREATE TABLE IF NOT EXISTS "ChipDisconnectionAnalysis" (
  "id" TEXT NOT NULL,
  "instanceName" TEXT NOT NULL,
  "disconnectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "messagesSentToday" INTEGER NOT NULL,
  "messagesSentWeek" INTEGER NOT NULL,
  "proxy" TEXT,
  "averageSendIntervalSeconds" DOUBLE PRECISION,
  "healthScore" INTEGER NOT NULL,
  "dailyLimit" INTEGER NOT NULL,
  "analysis" TEXT NOT NULL,
  "recommendations" JSONB NOT NULL,
  CONSTRAINT "ChipDisconnectionAnalysis_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ChipDisconnectionAnalysis_instanceName_disconnectedAt_idx"
  ON "ChipDisconnectionAnalysis"("instanceName", "disconnectedAt");
