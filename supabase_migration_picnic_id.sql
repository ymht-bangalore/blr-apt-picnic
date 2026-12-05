-- Migration: Separate picnic data using picnic_id (non-destructive)
-- Run this ONCE in your Supabase SQL Editor against your existing production database.
-- All existing Jul 2026 registrations are preserved and tagged with picnic_id = '2026-07'.

-- 1. Add picnic_id column and backfill existing rows to '2026-07'
ALTER TABLE public.registrations
    ADD COLUMN IF NOT EXISTS picnic_id TEXT NOT NULL DEFAULT '2026-07';

-- 2. Enforce non-empty picnic_id values
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'registrations_picnic_id_nonempty'
          AND conrelid = 'public.registrations'::regclass
    ) THEN
        ALTER TABLE public.registrations
            ADD CONSTRAINT registrations_picnic_id_nonempty CHECK (length(trim(picnic_id)) > 0);
    END IF;
END $$;

-- 3. Drop the backfill default so all new inserts must explicitly specify picnic_id
ALTER TABLE public.registrations
    ALTER COLUMN picnic_id DROP DEFAULT;

-- 4. Index for fast per-picnic queries ordered by newest first
CREATE INDEX IF NOT EXISTS idx_registrations_picnic_id_created_at
    ON public.registrations (picnic_id, created_at DESC);

-- Optional verification query:
-- SELECT picnic_id, count(*) FROM public.registrations GROUP BY picnic_id ORDER BY picnic_id;
