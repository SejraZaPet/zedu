-- Actual Cloud DB regression. Every inserted/changed row is rolled back.
BEGIN;
DO $$
DECLARE
 school constant uuid:='17840203-9bd6-47fc-97c3-726c4da82667';
 actor constant uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a';
 student constant uuid:='f5e87e00-4b0f-4ebc-9346-f2186d9101fe';
 class2 constant uuid:='40abff8f-8572-429b-96a4-cc9c1d94f9d6';
 class3 constant uuid:='ea31ecae-be78-457d-9376-62a5723b4b75';
BEGIN
 INSERT INTO public.class_practice_periods(class_id,school_id,valid_from,valid_to,created_by)
 VALUES(class2,school,current_date-1,current_date+30,actor),(class3,school,current_date-1,current_date+30,actor);
END $$;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 school constant uuid:='17840203-9bd6-47fc-97c3-726c4da82667';
 actor constant uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a';
 student constant uuid:='f5e87e00-4b0f-4ebc-9346-f2186d9101fe';
 teacher constant uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a';
 class2 constant uuid:='40abff8f-8572-429b-96a4-cc9c1d94f9d6';
 workplace constant uuid:='9ac4a301-443f-4f5e-a386-7b60b82bd4c6';
 payload jsonb;
 n integer;
 placement_id uuid;
 original_end date;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 IF NOT EXISTS(SELECT 1 FROM public.practice_class_student_roster(class2) WHERE student_id=student) THEN RAISE EXCEPTION 'NULL-school student missing from class roster'; END IF;
 IF EXISTS(SELECT 1 FROM public.practice_class_student_roster(class2) WHERE student_id=teacher) THEN RAISE EXCEPTION 'Teacher exposed as student in class roster'; END IF;
 payload:=public.practice_workplace_student_data(school);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'students') s WHERE (s->>'student_id')::uuid=student AND (s->>'class_id')::uuid=class2 AND s->>'field_key'='kuchar_cisnik') THEN RAISE EXCEPTION 'NULL-school student missing from workplace candidates'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'students') s WHERE (s->>'student_id')::uuid=teacher) THEN RAISE EXCEPTION 'Teacher exposed as workplace student'; END IF;
 n:=public.practice_assign_student_fields(class2,ARRAY[student],'kuchar_cisnik');
 IF n<>0 THEN RAISE EXCEPTION 'Same-field verification unexpectedly changed data'; END IF;
 BEGIN
  PERFORM public.practice_assign_student_fields(class2,ARRAY[teacher],'kuchar_cisnik');
  RAISE EXCEPTION 'Teacher field assignment accepted';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM<>'Někteří žáci nejsou ve třídě' THEN RAISE; END IF;
 END;
 n:=public.practice_assign_students_to_workplace(workplace,ARRAY[student],current_date+1,current_date+14,false);
 IF n<>1 THEN RAISE EXCEPTION 'NULL-school student assignment failed'; END IF;
 SELECT id,valid_to INTO placement_id,original_end FROM public.practice_placements WHERE student_id=student AND workplace_id=workplace AND ended_at IS NULL;
 IF placement_id IS NULL OR original_end<>current_date+14 THEN RAISE EXCEPTION 'Assignment readback failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_placements WHERE id=placement_id AND class_id=class2) THEN RAISE EXCEPTION 'Stable class selection failed'; END IF;
 BEGIN
  PERFORM public.practice_assign_students_to_workplace(workplace,ARRAY[student],current_date+1,current_date+14,true);
  RAISE EXCEPTION 'Move unexpectedly accepted despite existing validator';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM NOT LIKE 'Přesun se zachováním původního období blokuje stávající pravidlo%' THEN RAISE; END IF;
 END;
 IF (SELECT count(*) FROM public.practice_placements WHERE student_id=student)<>1 OR NOT EXISTS(SELECT 1 FROM public.practice_placements WHERE id=placement_id AND valid_to=original_end) THEN RAISE EXCEPTION 'Rejected move changed placement'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
