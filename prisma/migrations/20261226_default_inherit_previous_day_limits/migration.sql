-- Enable automatic previous-day limit inheritance by default for all existing and new chips
ALTER TABLE "WhatsAppInstance"
  ALTER COLUMN "inheritPreviousDayLimits" SET DEFAULT true;

UPDATE "WhatsAppInstance"
  SET "inheritPreviousDayLimits" = true
  WHERE "inheritPreviousDayLimits" = false;
