-- Read-only outcome: all temporary class memberships and field assignments are rolled back.
BEGIN;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 actor constant uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a';
 v_school constant uuid:='17840203-9bd6-47fc-97c3-726c4da82667';
 class1 constant uuid:='62308e58-60eb-4db7-bdda-e3b398933f18';
 students constant uuid[]:=ARRAY[
  '541c55fc-c539-44f9-8ecf-576f6e583195',
  '7f976eb2-9dfd-4a85-a84d-a50b86ab31ef',
  'e77ceb5c-b92e-4995-aad0-5037ce83d5b9',
  '0373ee19-6f28-4709-985d-2e3f85507fdc'
 ]::uuid[];
 sid uuid;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 IF NOT public.is_admin() THEN RAISE EXCEPTION 'Test actor is not global admin'; END IF;
 FOREACH sid IN ARRAY students LOOP
  IF public.is_preview_student(sid) OR public.is_demo_user(sid) THEN RAISE EXCEPTION 'Ordinary test student is preview/demo: %',sid; END IF;
  IF EXISTS(SELECT 1 FROM public.class_members WHERE class_id=class1 AND user_id=sid) THEN RAISE EXCEPTION 'Test requires student initially outside Č1.A: %',sid; END IF;
  -- ClassMembersDialog, includeOutside=false: school profile is visible, NULL-school profiles are not.
  IF (SELECT school_id FROM public.profiles WHERE id=sid)=v_school THEN
   IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=sid AND p.school_id=v_school) THEN RAISE EXCEPTION 'School student missing from default dialog query: %',sid; END IF;
  ELSE
   IF (SELECT school_id FROM public.profiles WHERE id=sid) IS NOT NULL THEN RAISE EXCEPTION 'Unexpected school for outside-school student: %',sid; END IF;
   IF EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=sid AND p.school_id=v_school) THEN RAISE EXCEPTION 'Outside-school student leaked into default dialog query: %',sid; END IF;
  END IF;
  -- ClassMembersDialog, includeOutside=true: no school predicate, all four ordinary students visible.
  IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=sid) THEN RAISE EXCEPTION 'Student missing from include-outside dialog query: %',sid; END IF;
 END LOOP;
END $$;
RESET ROLE;
INSERT INTO public.class_members(class_id,user_id)
SELECT '62308e58-60eb-4db7-bdda-e3b398933f18',sid FROM unnest(ARRAY[
 '541c55fc-c539-44f9-8ecf-576f6e583195',
 '7f976eb2-9dfd-4a85-a84d-a50b86ab31ef',
 'e77ceb5c-b92e-4995-aad0-5037ce83d5b9',
 '0373ee19-6f28-4709-985d-2e3f85507fdc'
]::uuid[]) sid;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 actor constant uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a';
 v_school constant uuid:='17840203-9bd6-47fc-97c3-726c4da82667';
 class1 constant uuid:='62308e58-60eb-4db7-bdda-e3b398933f18';
 workplace constant uuid:='9ac4a301-443f-4f5e-a386-7b60b82bd4c6';
 students constant uuid[]:=ARRAY[
  '541c55fc-c539-44f9-8ecf-576f6e583195',
  '7f976eb2-9dfd-4a85-a84d-a50b86ab31ef',
  'e77ceb5c-b92e-4995-aad0-5037ce83d5b9',
  '0373ee19-6f28-4709-985d-2e3f85507fdc'
 ]::uuid[];
 payload jsonb;
 sid uuid;
 n integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 IF NOT EXISTS(SELECT 1 FROM public.practice_workplaces WHERE id=workplace AND school_id=v_school AND 'kuchar_cisnik'=ANY(field_keys) AND archived_at IS NULL) THEN RAISE EXCEPTION 'Školní jídelna is not available for kuchar_cisnik'; END IF;
 n:=public.practice_assign_student_fields(class1,students,'kuchar_cisnik');
 IF n<>4 THEN RAISE EXCEPTION 'Expected four field assignments, got %',n; END IF;
 payload:=public.practice_workplace_student_data(school);
 FOREACH sid IN ARRAY students LOOP
  IF NOT EXISTS(SELECT 1 FROM public.practice_class_student_roster(class1) r WHERE r.student_id=sid) THEN RAISE EXCEPTION 'Student missing from class roster: %',sid; END IF;
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'students') s WHERE (s->>'student_id')::uuid=sid AND (s->>'class_id')::uuid=class1 AND s->>'field_key'='kuchar_cisnik') THEN RAISE EXCEPTION 'Student missing from Školní jídelna candidates: %',sid; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'students') s WHERE (s->>'student_id')::uuid='f5e87e00-4b0f-4ebc-9346-f2186d9101fe' AND (s->>'class_id')::uuid=class1) THEN RAISE EXCEPTION 'Technical preview account unexpectedly added to Č1.A candidates'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
