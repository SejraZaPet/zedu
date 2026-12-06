BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"4fbc5d51-172e-434a-a980-b52932f2bd9a","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT public.practice_can_manage_class('ea31ecae-be78-457d-9376-62a5723b4b75',auth.uid()) THEN RAISE EXCEPTION 'Administrátorka nemůže uložit období Č3.A'; END IF;
END $$;
INSERT INTO public.class_practice_periods(class_id,school_id,valid_from,valid_to,created_by) VALUES ('ea31ecae-be78-457d-9376-62a5723b4b75','17840203-9bd6-47fc-97c3-726c4da82667','2026-11-30','2027-08-31',auth.uid()) RETURNING id,class_id,valid_from,valid_to;
DO $$ BEGIN
 IF NOT public.practice_student_active('fdcd46a5-08f2-450e-a004-d051013f1d6c','ea31ecae-be78-457d-9376-62a5723b4b75','2026-12-06') THEN RAISE EXCEPTION 'Období 30. 11. 2026 až 31. 8. 2027 neaktivovalo deník žáka Č3.A'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.class_practice_periods WHERE class_id='ea31ecae-be78-457d-9376-62a5723b4b75' AND valid_from='2026-11-30' AND valid_to='2027-08-31') THEN RAISE EXCEPTION 'Uložená data období se liší'; END IF;
END $$;
ROLLBACK;
