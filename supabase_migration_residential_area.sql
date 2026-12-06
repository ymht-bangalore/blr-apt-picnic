-- Migration: Add residential_area column to registrations (non-destructive)
-- Run this ONCE in your Supabase SQL Editor against your existing production database.
-- Existing registrations (e.g. Jul 2026) are preserved with residential_area = NULL.

ALTER TABLE public.registrations
    ADD COLUMN IF NOT EXISTS residential_area TEXT;
