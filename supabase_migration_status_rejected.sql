-- Migration: Rename existing 'cancelled' status rows to 'rejected' (non-destructive)
-- Run this ONCE in your Supabase SQL Editor against your existing production database.
--
-- Background:
-- Previously, submission-level status = 'cancelled' was used when a payment could not be verified.
-- Going forward:
--   - Submission status: 'pending' | 'verified' | 'rejected' (payment not verified)
--   - Individual cancellation: stored per attendee in people[i].cancelled = true (non-refundable)

UPDATE public.registrations
SET status = 'rejected'
WHERE status = 'cancelled';

-- Optional verification query:
-- SELECT picnic_id, status, count(*) FROM public.registrations GROUP BY picnic_id, status ORDER BY picnic_id, status;
