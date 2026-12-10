-- Migration: Add bodyVariantsMedia JSON field
-- Stores variants with optional image: [{text: string, imageUrl: string | null}]

ALTER TABLE "Template"
ADD COLUMN "bodyVariantsMedia" JSONB DEFAULT '[]'::jsonb;

-- Migrate existing bodyVariants to new format (text only, no images)
UPDATE "Template"
SET "bodyVariantsMedia" = (
  SELECT jsonb_agg(jsonb_build_object('text', variant, 'imageUrl', NULL))
  FROM unnest("bodyVariants") AS variant
)
WHERE array_length("bodyVariants", 1) > 0;
