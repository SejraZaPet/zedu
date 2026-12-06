-- Rollback etapy E (obnoví původní příkaz portálu beze změny chování).
DROP FUNCTION IF EXISTS public.practice_portal_command(text,jsonb);
ALTER FUNCTION public.practice_portal_command_core(text,jsonb) RENAME TO practice_portal_command;
DELETE FROM public.practice_portal_audit WHERE event LIKE 'otp_%' OR event IN ('require_email_on','require_email_off','reset_email');
ALTER TABLE public.practice_portal_audit DROP CONSTRAINT practice_portal_audit_event_check;
ALTER TABLE public.practice_portal_audit ADD CONSTRAINT practice_portal_audit_event_check CHECK (event = ANY (ARRAY['generated','revoked','opened','login','failure','confirmation','logout','returned']));
DROP TABLE IF EXISTS public.practice_portal_otp_codes;
ALTER TABLE public.practice_portal_access DROP COLUMN IF EXISTS email_verified_at, DROP COLUMN IF EXISTS responsible_name, DROP COLUMN IF EXISTS email, DROP COLUMN IF EXISTS require_email;
