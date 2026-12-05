-- Fix ONLY practice_portal_command created by 0124 in this activation.
-- No profiles schema/data change; preserve the function's body and grants otherwise.
DO $fix$
DECLARE definition text; expression text := $expr$btrim(coalesce(pr.first_name,'')||' '||coalesce(pr.last_name,''))$expr$;
BEGIN
 SELECT pg_get_functiondef('public.practice_portal_command(text,jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,'pr.full_name','')))/length('pr.full_name') <> 2 THEN
  RAISE EXCEPTION 'Unexpected portal definition; do not modify';
 END IF;
 EXECUTE replace(definition,'pr.full_name',expression);
END $fix$;
