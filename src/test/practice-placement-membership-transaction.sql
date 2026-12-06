-- Actual Cloud DB regression. Every temporary row is rolled back; existing placement is untouched.
BEGIN;
DO $$
DECLARE
 v_school constant uuid:='17840203-9bd6-47fc-97c3-726c4da82667';
 v_actor constant uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a';
 v_student constant uuid:='fdcd46a5-08f2-450e-a004-d051013f1d6c';
 v_class2 constant uuid:='40abff8f-8572-429b-96a4-cc9c1d94f9d6';
 v_class3 constant uuid:='ea31ecae-be78-457d-9376-62a5723b4b75';
 v_existing constant uuid:='794a47e3-c4e2-4791-b666-43552ff7608c';
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.class_members WHERE class_id=v_class3 AND user_id=v_student) THEN RAISE EXCEPTION 'Student is not in Č3.A'; END IF;
 IF EXISTS(SELECT 1 FROM public.class_members WHERE class_id=v_class2 AND user_id=v_student) THEN RAISE EXCEPTION 'Test requires student outside Č2.A'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.school_modules WHERE school_id=v_school AND module='practice_diary' AND enabled AND active_from<=now() AND (active_to IS NULL OR active_to>=now())) THEN RAISE EXCEPTION 'Practice module inactive'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_placements WHERE id=v_existing AND class_id=v_class2 AND student_id=v_student AND valid_from='2026-12-06' AND valid_to='2027-08-31' AND ended_at IS NULL) THEN RAISE EXCEPTION 'Existing inconsistent placement changed before test'; END IF;
 IF EXISTS(SELECT 1 FROM public.class_practice_periods WHERE class_id=v_class3) THEN RAISE EXCEPTION 'Test requires Č3.A without periods'; END IF;
END $$;
INSERT INTO public.class_practice_periods(class_id,school_id,valid_from,valid_to,created_by)
VALUES('ea31ecae-be78-457d-9376-62a5723b4b75','17840203-9bd6-47fc-97c3-726c4da82667',current_date-1,current_date+30,'4fbc5d51-172e-434a-a980-b52932f2bd9a');
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 v_actor constant uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a';
 v_student constant uuid:='fdcd46a5-08f2-450e-a004-d051013f1d6c';
 v_class2 constant uuid:='40abff8f-8572-429b-96a4-cc9c1d94f9d6';
 v_class3 constant uuid:='ea31ecae-be78-457d-9376-62a5723b4b75';
 v_workplace constant uuid:='9ac4a301-443f-4f5e-a386-7b60b82bd4c6';
 v_existing constant uuid:='794a47e3-c4e2-4791-b666-43552ff7608c';
 v_new uuid;
 v_payload jsonb;
 n integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',v_actor::text,true);
 BEGIN
  PERFORM public.practice_assign_students_to_workplace_classes(v_workplace,ARRAY[v_student],ARRAY[v_class2],'2027-09-01','2027-09-30',false);
  RAISE EXCEPTION 'Non-member Č2.A assignment was accepted';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM<>'Žák není členem vybrané třídy' THEN RAISE; END IF;
 END;
 n:=public.practice_assign_students_to_workplace_classes(v_workplace,ARRAY[v_student],ARRAY[v_class3],'2027-09-01','2027-09-30',false);
 IF n<>1 THEN RAISE EXCEPTION 'Č3.A assignment failed: %',n; END IF;
 SELECT id INTO v_new FROM public.practice_placements WHERE student_id=v_student AND workplace_id=v_workplace AND valid_from='2027-09-01' AND valid_to='2027-09-30';
 IF v_new IS NULL OR NOT EXISTS(SELECT 1 FROM public.practice_placements WHERE id=v_new AND class_id=v_class3) THEN RAISE EXCEPTION 'Placement did not keep selected member class Č3.A'; END IF;
 v_payload:=public.practice_workplace_student_data('17840203-9bd6-47fc-97c3-726c4da82667');
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_payload->'placements') p WHERE (p->>'id')::uuid=v_existing AND (p->>'class_id')::uuid=v_class2 AND p->>'first_name'='Testovací' AND p->>'class_name'='Č2.A') THEN RAISE EXCEPTION 'Existing inconsistent placement disappeared from workplace data'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_payload->'placements') p WHERE (p->>'id')::uuid=v_new AND (p->>'class_id')::uuid=v_class3 AND p->>'class_name'='Č3.A') THEN RAISE EXCEPTION 'New Č3.A placement missing from workplace data'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_placements WHERE id=v_existing AND class_id=v_class2 AND valid_from='2026-12-06' AND valid_to='2027-08-31' AND ended_at IS NULL) THEN RAISE EXCEPTION 'Existing placement changed during test'; END IF;
 PERFORM set_config('request.jwt.claim.sub',v_student::text,true);
 IF NOT EXISTS(SELECT 1 FROM public.my_practice_diary_classes() c WHERE c.class_id=v_class3 AND c.class_name='Č3.A') THEN RAISE EXCEPTION 'Student diary class is not visible after field and period setup'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
