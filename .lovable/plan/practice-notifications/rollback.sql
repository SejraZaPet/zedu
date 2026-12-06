DROP TRIGGER IF EXISTS practice_week_returns_notify ON public.practice_week_returns;
DROP TRIGGER IF EXISTS practice_portal_confirmations_notify ON public.practice_portal_confirmations;
DROP FUNCTION IF EXISTS public.practice_notify_week_returned();
DROP FUNCTION IF EXISTS public.practice_notify_week_confirmed();
