-- Add SCREENX to PlacementType and CreativeFormat enums.
-- Target: Caytech physical display at exactly 640 × 400 pixels. The ad
-- selection layer enforces strict-match (0% tolerance) and no fallback
-- for this type, so a mismatched creative is never shown on hardware.
--
-- Apply via the Neon SQL editor against the pooled DATABASE_URL (the
-- Netlify build step cannot run `prisma migrate deploy` through pgbouncer).
-- This script is idempotent — safe to re-run.

ALTER TYPE "PlacementType"  ADD VALUE IF NOT EXISTS 'SCREENX';
ALTER TYPE "CreativeFormat" ADD VALUE IF NOT EXISTS 'SCREENX';

-- Mark this migration applied so prisma won't try to re-run it.
INSERT INTO "_prisma_migrations" (
  id, checksum, migration_name, started_at, finished_at, applied_steps_count
)
SELECT
  gen_random_uuid()::text,
  'manual',
  '0010_screenx_placement',
  NOW(),
  NOW(),
  1
WHERE NOT EXISTS (
  SELECT 1 FROM "_prisma_migrations" WHERE migration_name = '0010_screenx_placement'
);
