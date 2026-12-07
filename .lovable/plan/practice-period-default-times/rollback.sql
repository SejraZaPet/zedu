-- Rollback for 0160. Removes only the two new optional columns; no other data touched.
BEGIN;
ALTER TABLE public.class_practice_periods DROP CONSTRAINT IF EXISTS class_practice_periods_default_times_check;
ALTER TABLE public.class_practice_periods DROP COLUMN IF EXISTS default_start_time, DROP COLUMN IF EXISTS default_end_time;
COMMIT;
