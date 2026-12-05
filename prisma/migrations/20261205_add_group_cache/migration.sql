-- CreateTable
CREATE TABLE "WhatsAppGroupCache" (
    "id" TEXT NOT NULL,
    "instanceName" TEXT NOT NULL,
    "groupJid" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT,
    "participantCount" INTEGER,
    "lastSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppGroupCache_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppGroupCache_instanceName_groupJid_key" ON "WhatsAppGroupCache"("instanceName", "groupJid");

-- CreateIndex
CREATE INDEX "WhatsAppGroupCache_instanceName_idx" ON "WhatsAppGroupCache"("instanceName");
