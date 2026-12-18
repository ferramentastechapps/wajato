-- Migration: add_contact_preferred_instance
-- Armazena o chip (instância WhatsApp) com o qual o lead conversou ou selecionado manualmente para envio de notificações

ALTER TABLE "Contact"
  ADD COLUMN IF NOT EXISTS "preferredInstanceName" TEXT;
