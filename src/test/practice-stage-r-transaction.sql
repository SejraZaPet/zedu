-- Real trial week, all changes rolled back. No cleanup DELETE is used.
BEGIN;
CREATE TEMP TABLE practice_r_before ON COMMIT DROP AS SELECT
 (SELECT to_jsonb(w) FROM public.practice_diary_weeks w WHERE w.id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6') AS week,
 (SELECT count(*) FROM public.practice_week_returns) AS returns,
 (SELECT count(*) FROM public.practice_week_checks) AS checks;
SELECT set_config('request.jwt.claims','{"sub":"4fbc5d51-172e-434a-a980-b52932f2bd9a","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.practice_attendance_grid('ea31ecae-be78-457d-9376-62a5723b4b75','2026-12-01','2026-12-01') WHERE student_id='fdcd46a5-08f2-450e-a004-d051013f1d6c' AND status IS NULL AND diary_status='P' AND diary_from='07:00'::time AND diary_to='14:30'::time AND diary_hours=7.5) THEN RAISE EXCEPTION 'R1: odeslaný deník neodvozuje P a časy';END IF;
 BEGIN PERFORM public.practice_school_return_week('e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6','Nepovolený pokus');RAISE EXCEPTION 'R4: třídní vrátil týden';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"f9fc8f7f-0e81-4120-96a6-eb73ce34652b","role":"authenticated"}',true);
DO $$ BEGIN
 BEGIN PERFORM public.practice_school_return_week('e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6','Demo pokus');RAISE EXCEPTION 'R4: demo vrátilo týden';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"248bbb05-2211-4de2-99a4-e4c86e4e63da","role":"authenticated"}',true);
DO $$ DECLARE result record;BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.my_practice_review_queue('2026-11-30','2026-11-30') WHERE week_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND reviewed AND grade=2 AND hours=37.5 AND day_count=5 AND NOT checked) THEN RAISE EXCEPTION 'R2: chybí řádek známky a součtů';END IF;
 SELECT * INTO result FROM public.practice_week_checks_set(ARRAY['e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6']::uuid[],true);
 IF NOT result.changed THEN RAISE EXCEPTION 'R3: hodnocený týden nešlo zkontrolovat';END IF;
 PERFORM public.practice_school_return_week('e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6','[TEST R ROLLBACK] Chybí doplnit úterý');
 IF NOT EXISTS(SELECT 1 FROM public.practice_diary_weeks WHERE id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND status='draft') THEN RAISE EXCEPTION 'R4: týden není draft';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_week_returns WHERE week_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND returned_source='school' AND resubmitted_at IS NULL) THEN RAISE EXCEPTION 'R4: chybí historie vrácení školy';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND invalidated_at IS NOT NULL) THEN RAISE EXCEPTION 'R4: staré hodnocení je stále platné';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_week_checks WHERE week_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND revoked_at IS NOT NULL) THEN RAISE EXCEPTION 'R4: kontrola nebyla zrušena';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_log WHERE target_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND action='practice_week_returned') THEN RAISE EXCEPTION 'R4: chybí školní audit';END IF;
 BEGIN PERFORM public.practice_school_return_week('e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6','Druhé vrácení');RAISE EXCEPTION 'R4: draft byl vrácen znovu';EXCEPTION WHEN raise_exception THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"4fbc5d51-172e-434a-a980-b52932f2bd9a","role":"authenticated"}',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.practice_attendance_grid('ea31ecae-be78-457d-9376-62a5723b4b75','2026-12-01','2026-12-01') WHERE student_id='fdcd46a5-08f2-450e-a004-d051013f1d6c' AND diary_status IS NOT NULL) THEN RAISE EXCEPTION 'R1/R4: vrácený draft stále odvozuje docházku';END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"fdcd46a5-08f2-450e-a004-d051013f1d6c","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.my_practice_diary_feedback() WHERE week_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND return_source='school' AND resubmitted_at IS NULL AND NOT checked AND invalid_grade=2) THEN RAISE EXCEPTION 'R4: žák nevidí důvod, zrušenou kontrolu a neplatnou známku';END IF;
 UPDATE public.practice_diary_weeks SET status='submitted' WHERE id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND student_id=auth.uid() AND status='draft';
 IF NOT FOUND THEN RAISE EXCEPTION 'R4: žák nemůže znovu odeslat';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_week_returns WHERE week_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND resubmitted_at IS NOT NULL) THEN RAISE EXCEPTION 'R4: opětovné odeslání neuzavřelo vrácení';END IF;
 IF public.my_practice_week_checked('e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6') THEN RAISE EXCEPTION 'R4: kontrola se po odeslání obnovila';END IF;
END $$;
DO $$ DECLARE sid uuid:=gen_random_uuid();result jsonb;BEGIN
 INSERT INTO public.practice_portal_sessions(id,access_id,nonce_hash) VALUES(sid,'92a1a014-8f04-43fb-90c0-f81dcd9f9cf6',repeat('a',64));
 SELECT public.practice_portal_command('return',jsonb_build_object('session_id',sid,'nonce_hash',repeat('a',64),'week_id','e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6','reason','[TEST R ROLLBACK] Pracoviště žádá doplnění','responsible_name','Test Osoba')) INTO result;
 IF result->>'ok'<>'true' THEN RAISE EXCEPTION 'R4: portál nevrátil vlastní týden: %',result;END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_diary_weeks WHERE id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND status='draft') THEN RAISE EXCEPTION 'R4: portál nenechal draft';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_portal_audit WHERE week_id='e7dbf3a5-2863-4c5e-b17f-ef7b2051b0d6' AND event='returned' AND session_id=sid) THEN RAISE EXCEPTION 'R4: chybí portálový audit';END IF;
END $$;
DO $$ BEGIN
 IF (SELECT week FROM practice_r_before)->>'status'<>'submitted' THEN RAISE EXCEPTION 'Neočekávaný výchozí stav testu';END IF;
 IF has_table_privilege('authenticated','public.practice_week_checks','INSERT') OR has_table_privilege('authenticated','public.practice_week_checks','UPDATE') OR has_table_privilege('anon','public.practice_week_returns','SELECT') OR has_function_privilege('anon','public.practice_school_return_week(uuid,text)','EXECUTE') THEN RAISE EXCEPTION 'R3/R4: neoprávněný grant';END IF;
END $$;
ROLLBACK;
