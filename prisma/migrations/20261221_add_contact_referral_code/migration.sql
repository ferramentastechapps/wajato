-- Migration: add_contact_referral_code
-- Armazena o código de indicação extraído de mensagens do cliente ou webhook do site

ALTER TABLE "Contact"
  ADD COLUMN IF NOT EXISTS "referralCode" TEXT;
