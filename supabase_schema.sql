-- BLR Picnic Registration Database Schema
-- Run this in your Supabase SQL Editor (https://supabase.com)

-- =========================================================================
-- DEBUG / CLEANUP STEP: Run this block to clean up any conflicting policies
-- =========================================================================
DO
$$
DECLARE
pol record;
BEGIN
    -- Drop all existing policies on public.registrations table
FOR pol IN
SELECT policyname
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'registrations' LOOP
        EXECUTE format('DROP POLICY %I ON public.registrations', pol.policyname);
END LOOP;

    -- Drop all existing custom policies on storage.objects for the screenshots bucket
FOR pol IN
SELECT policyname
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND policyname LIKE '%screenshots%' LOOP
        EXECUTE format('DROP POLICY %I ON storage.objects', pol.policyname);
END LOOP;
END $$;


-- 1. Create the registrations table
-- MIGRATION NOTE FOR EXISTING TABLES:
-- If your registrations table already exists (e.g. with Jul 2026 data), do NOT recreate the table.
-- Run `supabase_migration_picnic_id.sql` in the Supabase SQL Editor to safely add `picnic_id`
-- and tag existing rows as '2026-07' without clearing any data.
-- Run `supabase_migration_residential_area.sql` to safely add `residential_area` for Dec 2026+.
-- Run `supabase_migration_status_rejected.sql` to rename legacy 'cancelled' rows to 'rejected'.
-- Run `supabase_migration_bus_assignment.sql` to safely add `assigned_bus` and `boarding_stop`.

CREATE TABLE IF NOT EXISTS public.registrations
(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    picnic_id TEXT NOT NULL CHECK (length(trim(picnic_id)) > 0), -- e.g. '2026-07', '2026-12'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    people JSONB NOT NULL, -- Stores array of objects: [{"name": "Mahatma Name", "mobile": "9876543210", "cancelled": false}]
    amount INTEGER NOT NULL, -- Total calculated amount based on age group fare
    pickup_point TEXT NOT NULL DEFAULT 'Self', -- Boarding point for bus or Self
    residential_area TEXT, -- Residential area entered by registrant (used to plan final pickup points)
    assigned_bus TEXT, -- Admin-assigned bus route (empty/NULL by default)
    boarding_stop TEXT, -- Admin-assigned boarding stop on the assigned bus (empty/NULL by default)
    screenshot_url TEXT NOT NULL, -- URL of the uploaded screenshot
    status TEXT DEFAULT 'pending'::text NOT NULL -- pending, verified, rejected
);

-- Composite index for fast per-picnic filtering ordered by submission time
CREATE INDEX IF NOT EXISTS idx_registrations_picnic_id_created_at
    ON public.registrations (picnic_id, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

-- 2. Configure RLS Policies for registrations table
-- Allow all roles (anonymous, authenticated, etc.) to register (insert only)
CREATE
POLICY "Allow public insert to registrations"
ON public.registrations 
FOR INSERT 
WITH CHECK (true);

CREATE
POLICY "Allow admin read access"
ON public.registrations 
FOR
SELECT
    TO authenticated
    USING (true);

-- Allow public to select registrations (required for UPDATE filters to locate the row)
CREATE
POLICY "Allow public select of pending registrations"
ON public.registrations
FOR
SELECT
    TO anon, authenticated
    USING (status = 'pending');

CREATE
POLICY "Allow admin update access"
ON public.registrations 
FOR
UPDATE
    TO authenticated
    USING (true);

-- Allow public to update pending registrations (e.g. to attach screenshots)
CREATE
POLICY "Allow public update of pending registrations"
ON public.registrations
FOR
UPDATE
    USING (status = 'pending')
WITH CHECK (status = 'pending');


-- 3. Storage Setup for Payment Screenshots
-- Note: Create a bucket named "screenshots" in the Supabase Dashboard under Storage.
-- Make sure the bucket is set to "Public" so screenshots can be resolved via public URL,
-- or run the SQL below to create it and configure security:

INSERT INTO storage.buckets (id, name, public)
VALUES ('screenshots', 'screenshots', true) ON CONFLICT (id) DO NOTHING;

-- Storage Security Policies for 'screenshots' bucket
-- Allow public uploads (any role)
CREATE
POLICY "Allow public upload to screenshots"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'screenshots');

-- Allow public read of screenshots (so admin and app can view them)
CREATE
POLICY "Allow public read of screenshots"
ON storage.objects
FOR
SELECT
    USING (bucket_id = 'screenshots');
