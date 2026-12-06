-- Rollback-only check (0158): a session of workplace A never sees students or pending counts of workplace B.
-- Run as a privileged role inside psql; everything is rolled back.
BEGIN;
-- Fixture: pick two workplaces with active placements; replace ids as needed.
-- SELECT public.practice_portal_command_core('students', jsonb_build_object('session_hash', '<hash of session for workplace A>'));
-- Expect: every returned id has an active placement at workplace A only, and
-- pocet_cekajicich_tydnu counts only weeks whose placement belongs to workplace A.
DO $t$
DECLARE def text := pg_get_functiondef('public.practice_portal_command_core(text,jsonb)'::regprocedure);
BEGIN
  IF position('pp.workplace_id=a.workplace_id' in def)=0 OR position('p.workplace_id=a.workplace_id' in def)=0 THEN
    RAISE EXCEPTION 'students list or pending count not scoped to the session workplace';
  END IF;
  IF has_function_privilege('anon','public.practice_portal_command_core(text,jsonb)','execute')
     OR has_function_privilege('authenticated','public.practice_portal_command_core(text,jsonb)','execute') THEN
    RAISE EXCEPTION 'core command must stay service-only';
  END IF;
END $t$;
ROLLBACK;
