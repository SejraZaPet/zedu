BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"4fbc5d51-172e-434a-a980-b52932f2bd9a","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT public.practice_can_manage_class('ea31ecae-be78-457d-9376-62a5723b4b75',auth.uid()) THEN RAISE EXCEPTION 'Administrátorka nemůže uložit období Č3.A'; END IF;
END $$;
-- Testovací řádek je vždy pouze v této vrácené transakci; skutečná období neměníme.
INSERT INTO public.class_practice_periods(id,class_id,school_id,valid_from,valid_to,note,created_by) VALUES ('8048ad32-f2ea-44e5-a679-28a61976aef1','ea31ecae-be78-457d-9376-62a5723b4b75','17840203-9bd6-47fc-97c3-726c4da82667','2026-11-30','2027-05-31','Praxe Č3.A',auth.uid()) RETURNING id,class_id,valid_from,valid_to,note;
DO $$ BEGIN
 IF NOT public.practice_student_active('fdcd46a5-08f2-450e-a004-d051013f1d6c','ea31ecae-be78-457d-9376-62a5723b4b75','2026-12-06') THEN RAISE EXCEPTION 'Období 30. 11. 2026 až 31. 5. 2027 neaktivovalo deník žáka Č3.A'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.class_practice_periods WHERE id='8048ad32-f2ea-44e5-a679-28a61976aef1' AND class_id='ea31ecae-be78-457d-9376-62a5723b4b75' AND valid_from='2026-11-30' AND valid_to='2027-05-31' AND note='Praxe Č3.A') THEN RAISE EXCEPTION 'Uložená data období se liší'; END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"fdcd46a5-08f2-450e-a004-d051013f1d6c","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.my_practice_diary_classes() WHERE class_id='ea31ecae-be78-457d-9376-62a5723b4b75') THEN RAISE EXCEPTION 'my_practice_diary_classes nenabízí žákovi Č3.A'; END IF;
END $$;
SELECT * FROM public.my_practice_diary_classes();
ROLLBACK;
