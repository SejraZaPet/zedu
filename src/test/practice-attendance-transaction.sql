-- All inserts/updates in this test are rolled back, never cleaned up with DELETE.
BEGIN;
CREATE TEMP TABLE practice_settings_before ON COMMIT DROP AS SELECT
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.class_practice_periods t) periods,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.practice_rotation_presets t) presets,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.practice_rotation_exceptions t) exceptions,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.student_practice_overrides t) overrides;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"4fbc5d51-172e-434a-a980-b52932f2bd9a","role":"authenticated"}',true);
DO $$ DECLARE c uuid:='ea31ecae-be78-457d-9376-62a5723b4b75';s uuid:='fdcd46a5-08f2-450e-a004-d051013f1d6c';r public.practice_attendance;BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.practice_attendance_grid(c,'2026-11-30','2026-12-06') WHERE student_id=s AND day='2026-12-01' AND diary_status='P' AND diary_confirmation='confirmed' AND diary_from IS NOT NULL AND diary_to IS NOT NULL) THEN RAISE EXCEPTION 'Potvrzený den a hodiny nejsou dostupné';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_diary_attendance(c,'2026-12-01','2026-12-01') WHERE student_id=s AND confirmation_state='confirmed') THEN RAISE EXCEPTION 'Omezený pohled nepotvrdil pracoviště';END IF;
 SELECT * INTO r FROM public.practice_attendance_save(c,s,'2026-12-01','P','Rollback oprava');
 IF r.status<>'P' OR r.set_by<>auth.uid() THEN RAISE EXCEPTION 'P nebo autor nebyli uloženi'; END IF;
 SELECT * INTO r FROM public.practice_attendance_save(c,s,'2026-12-01','N','Rollback oprava');
 IF r.status<>'N' THEN RAISE EXCEPTION 'N nebylo uloženo'; END IF;
 SELECT * INTO r FROM public.practice_attendance_save(c,s,'2026-12-01','O','Rollback oprava');
 IF r.status<>'O' OR (SELECT count(*) FROM public.practice_attendance WHERE student_id=s AND day='2026-12-01')<>1 THEN RAISE EXCEPTION 'O/unikát selhal'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_attendance_grid(c,'2026-11-30','2026-12-06') WHERE student_id=s AND day='2026-12-01' AND status='O' AND planned AND can_write) THEN RAISE EXCEPTION 'Čtení po zápisu selhalo'; END IF;
 BEGIN PERFORM public.practice_attendance_save(c,s,'2026-12-25','P','Rollback oprava');RAISE EXCEPTION 'Svátek byl povolen';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN PERFORM public.practice_attendance_save(c,s,'2027-09-01','P','Rollback oprava');RAISE EXCEPTION 'Mimo období bylo povoleno';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN PERFORM public.practice_attendance_save(c,'f5e87e00-4b0f-4ebc-9346-f2186d9101fe','2026-12-01','P','Rollback oprava');RAISE EXCEPTION 'Preview byl povolen';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN PERFORM public.practice_attendance_save(c,s,'2026-12-01','X','Rollback oprava');RAISE EXCEPTION 'Neplatný stav povolen';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN UPDATE public.practice_attendance SET day='2026-12-02' WHERE student_id=s AND day='2026-12-01';RAISE EXCEPTION 'Identita byla změněna';EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Identitu záznamu docházky nelze měnit' THEN RAISE; END IF;END;
 IF has_table_privilege('authenticated','public.practice_attendance','DELETE') OR has_table_privilege('anon','public.practice_attendance','SELECT') OR has_function_privilege('anon','public.practice_attendance_grid(uuid,date,date)','EXECUTE') THEN RAISE EXCEPTION 'Neoprávněný grant'; END IF;
 IF NOT public.practice_attendance_holiday('2026-04-03') OR NOT public.practice_attendance_holiday('2026-04-06') OR public.practice_attendance_holiday('2026-04-07') THEN RAISE EXCEPTION 'Velikonoce jsou chybné'; END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"248bbb05-2211-4de2-99a4-e4c86e4e63da","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT public.practice_attendance_readable('ea31ecae-be78-457d-9376-62a5723b4b75','fdcd46a5-08f2-450e-a004-d051013f1d6c') THEN RAISE EXCEPTION 'OV nevidí svůj obor';END IF;
 IF public.practice_attendance_readable('ea31ecae-be78-457d-9376-62a5723b4b75','28bdf688-b494-46fe-ba2e-6c2a660bb250') THEN RAISE EXCEPTION 'OV vidí cizí obor';END IF;
 IF NOT public.practice_attendance_writable('ea31ecae-be78-457d-9376-62a5723b4b75') THEN RAISE EXCEPTION 'OV nemůže opravovat vlastní obor';END IF;
 IF EXISTS(SELECT 1 FROM public.practice_attendance_grid('ea31ecae-be78-457d-9376-62a5723b4b75','2026-11-30','2026-12-06') WHERE NOT can_write OR student_id='28bdf688-b494-46fe-ba2e-6c2a660bb250') THEN RAISE EXCEPTION 'OV nemá opravu nebo vidí cizí obor';END IF;
 BEGIN PERFORM public.practice_attendance_save('ea31ecae-be78-457d-9376-62a5723b4b75','fdcd46a5-08f2-450e-a004-d051013f1d6c','2026-12-01','P','');RAISE EXCEPTION 'Prázdný důvod byl povolen';EXCEPTION WHEN check_violation THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"11d2b1b8-b1f3-4642-8914-d86de618d80b","role":"authenticated"}',true);
DO $$ BEGIN
 IF public.practice_attendance_writable('40abff8f-8572-429b-96a4-cc9c1d94f9d6') THEN RAISE EXCEPTION 'Třídní stále má zápis vlastní třídy';END IF;
 IF EXISTS(SELECT 1 FROM public.practice_attendance_grid('40abff8f-8572-429b-96a4-cc9c1d94f9d6','2026-12-01','2026-12-07') WHERE can_write) THEN RAISE EXCEPTION 'Třídní mřížka nabízí opravu';END IF;
 IF public.practice_attendance_writable('ea31ecae-be78-457d-9376-62a5723b4b75') THEN RAISE EXCEPTION 'Třídní má zápis cizí třídy';END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"e52c3680-ae58-43a2-be0d-4a75ee983174","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT public.practice_attendance_writable('62308e58-60eb-4db7-bdda-e3b398933f18') THEN RAISE EXCEPTION 'OV+třídní nemá zápis své třídy';END IF;
 IF public.practice_attendance_writable('ea31ecae-be78-457d-9376-62a5723b4b75') THEN RAISE EXCEPTION 'OV+třídní zapisuje cizí třídu';END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"fdcd46a5-08f2-450e-a004-d051013f1d6c","role":"authenticated"}',true);
DO $$ BEGIN
 IF public.practice_attendance_writable('ea31ecae-be78-457d-9376-62a5723b4b75') OR public.practice_attendance_readable('ea31ecae-be78-457d-9376-62a5723b4b75',auth.uid()) THEN RAISE EXCEPTION 'Žák má práva docházky';END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT periods FROM practice_settings_before) IS DISTINCT FROM (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.class_practice_periods t)
 OR (SELECT presets FROM practice_settings_before) IS DISTINCT FROM (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.practice_rotation_presets t)
 OR (SELECT exceptions FROM practice_settings_before) IS DISTINCT FROM (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.practice_rotation_exceptions t)
 OR (SELECT overrides FROM practice_settings_before) IS DISTINCT FROM (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM public.student_practice_overrides t)
 THEN RAISE EXCEPTION 'Docházka změnila třídní nebo individuální nastavení'; END IF;
END $$;
ROLLBACK;
