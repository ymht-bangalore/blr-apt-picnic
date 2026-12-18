-- Migration: Add assigned_bus and boarding_stop columns to registrations (non-destructive)
-- Run this ONCE in your Supabase SQL Editor against your existing production database.
-- Existing registrations are preserved with assigned_bus = NULL and boarding_stop = NULL (empty by default).

ALTER TABLE public.registrations
    ADD COLUMN IF NOT EXISTS assigned_bus TEXT,
    ADD COLUMN IF NOT EXISTS boarding_stop TEXT;
