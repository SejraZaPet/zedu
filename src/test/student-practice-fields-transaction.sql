-- Run in one transaction ending ROLLBACK. Prefix with pending changes before activation.
BEGIN;
-- Actual DB transactional matrix; all fixture rows and function replacements roll back.
DO $$DECLARE v_school uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; v_lead uuid:='11d2b1b8-b1f3-4642-8914-d86de618d80b'; v_head uuid:='248bbb05-2211-4de2-99a4-e4c86e4e63da'; v_teacher uuid:='271b366a-e0b7-4af5-bde9-79fde8281a8d'; v_sadmin uuid:='8847c3d1-c460-4a43-a59e-456a0613ed6d'; ids uuid[]; BEGIN
 IF NOT public.is_school_admin_of(v_school,v_sadmin) THEN RAISE EXCEPTION 'Školní admin pro test není dostupný'; END IF;
 SELECT array_agg(id ORDER BY id) INTO ids FROM (SELECT p.id FROM public.profiles p WHERE p.school_id=v_school AND NOT public.is_demo_user(p.id) AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role='user') AND NOT EXISTS(SELECT 1 FROM public.preview_students s WHERE s.student_id=p.id) AND NOT EXISTS(SELECT 1 FROM public.practice_placements a WHERE a.student_id=p.id AND a.ended_at IS NULL) ORDER BY p.id LIMIT 4)x;
 IF cardinality(ids)<>4 THEN RAISE EXCEPTION 'Testovací žáci nejsou dostupní'; END IF;
 PERFORM set_config('qa.ids',ids::text,true); PERFORM set_config('request.jwt.claim.sub',v_head::text,true);
 INSERT INTO public.classes(id,name,school_id) VALUES('bb230300-0000-4000-8000-000000000001','QA-RIGHTS-ROLLBACK',v_school);
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES('bb230300-0000-4000-8000-000000000001',v_school,'hotelnictvi',v_head),('bb230300-0000-4000-8000-000000000001',v_school,'ekonomika',v_head);
 INSERT INTO public.class_members(class_id,user_id) SELECT 'bb230300-0000-4000-8000-000000000001',unnest(ids);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,field_key,valid_from,granted_by) VALUES(v_school,v_lead,'practice_lead','hotelnictvi',current_date-1,v_head);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,class_id,valid_from,granted_by) VALUES(v_school,v_teacher,'class_teacher','bb230300-0000-4000-8000-000000000001',current_date-1,v_head);
 INSERT INTO public.school_leadership_delegates(school_id,user_id,granted_by) VALUES(v_school,v_head,v_head) ON CONFLICT DO NOTHING;
 INSERT INTO public.practice_companies(id,school_id,name,created_by) VALUES('bb230300-0000-4000-8000-000000000002',v_school,'QA-RIGHTS-ROLLBACK',v_head);
 INSERT INTO public.practice_workplaces(id,school_id,company_id,name,field_keys,created_by) VALUES('bb230300-0000-4000-8000-000000000003',v_school,'bb230300-0000-4000-8000-000000000002','QA-H',ARRAY['hotelnictvi'],v_head),('bb230300-0000-4000-8000-000000000004',v_school,'bb230300-0000-4000-8000-000000000002','QA-E',ARRAY['ekonomika'],v_head);
END $$;
DO $$DECLARE ids uuid[]:=current_setting('qa.ids')::uuid[]; n int; c text:='bb230300-0000-4000-8000-000000000001'; BEGIN
 PERFORM set_config('request.jwt.claim.sub','271b366a-e0b7-4af5-bde9-79fde8281a8d',true); SET LOCAL ROLE authenticated;
 BEGIN EXECUTE format('SELECT public.practice_assign_student_fields(%L,ARRAY[%L]::uuid[],%L)',c,ids[1],'hotelnictvi'); RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Nemáte oprávnění%' THEN RAISE; END IF; END;
 BEGIN EXECUTE format('SELECT public.practice_assign_students_to_workplace(%L,ARRAY[%L]::uuid[],current_date,current_date+7,false)','bb230300-0000-4000-8000-000000000003',ids[1]); RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Nemáte oprávnění%' THEN RAISE; END IF; END;
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','11d2b1b8-b1f3-4642-8914-d86de618d80b',true); SET LOCAL ROLE authenticated;
 n:=public.practice_assign_student_fields(c::uuid,ARRAY[ids[1]],'hotelnictvi'); IF n<>1 THEN RAISE EXCEPTION 'OV vlastní obor'; END IF;
 BEGIN EXECUTE format('SELECT public.practice_assign_student_fields(%L,ARRAY[%L]::uuid[],%L)',c,ids[2],'ekonomika'); RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Nemáte oprávnění%' THEN RAISE; END IF; END;
 n:=public.practice_assign_students_to_workplace('bb230300-0000-4000-8000-000000000003',ARRAY[ids[1]],current_date,current_date+7,false); IF n<>1 THEN RAISE EXCEPTION 'OV vlastní pracoviště'; END IF;
 BEGIN EXECUTE format('SELECT public.practice_assign_students_to_workplace(%L,ARRAY[%L]::uuid[],current_date,current_date+7,false)','bb230300-0000-4000-8000-000000000004',ids[2]); RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Nemáte oprávnění%' THEN RAISE; END IF; END;
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','248bbb05-2211-4de2-99a4-e4c86e4e63da',true); SET LOCAL ROLE authenticated;
 n:=public.practice_assign_student_fields(c::uuid,ARRAY[ids[2]],'ekonomika'); IF n<>1 THEN RAISE EXCEPTION 'vedení obor'; END IF;
 n:=public.practice_assign_students_to_workplace('bb230300-0000-4000-8000-000000000004',ARRAY[ids[2]],current_date,current_date+7,false); IF n<>1 THEN RAISE EXCEPTION 'vedení pracoviště'; END IF;
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','11d2b1b8-b1f3-4642-8914-d86de618d80b',true); SET LOCAL ROLE authenticated;
 BEGIN EXECUTE format('SELECT public.practice_assign_student_fields(%L,ARRAY[%L]::uuid[],%L)',c,ids[2],'hotelnictvi'); RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Žáky jiného oboru%' THEN RAISE; END IF; END;
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','8847c3d1-c460-4a43-a59e-456a0613ed6d',true); SET LOCAL ROLE authenticated;
 n:=public.practice_assign_student_fields(c::uuid,ARRAY[ids[3]],'ekonomika'); IF n<>1 THEN RAISE EXCEPTION 'admin školy obor'; END IF;
 n:=public.practice_assign_students_to_workplace('bb230300-0000-4000-8000-000000000004',ARRAY[ids[3]],current_date,current_date+7,false); IF n<>1 THEN RAISE EXCEPTION 'admin školy pracoviště'; END IF;
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','271b366a-e0b7-4af5-bde9-79fde8281a8d',true); SET LOCAL ROLE authenticated;
 SELECT count(*) INTO n FROM public.student_practice_fields WHERE class_id=c::uuid; IF n<>3 THEN RAISE EXCEPTION 'Třídní nečte obory (%).',n; END IF;
 RESET ROLE;
END $$;
DO $$DECLARE demo uuid; ids uuid[]:=current_setting('qa.ids')::uuid[]; BEGIN
 SELECT id INTO demo FROM public.profiles WHERE public.is_demo_user(id) ORDER BY id LIMIT 1; IF demo IS NULL THEN RAISE EXCEPTION 'Demo identita chybí'; END IF;
 PERFORM set_config('request.jwt.claim.sub',demo::text,true); SET LOCAL ROLE authenticated;
 BEGIN EXECUTE format('SELECT public.practice_assign_student_fields(%L,ARRAY[%L]::uuid[],%L)','bb230300-0000-4000-8000-000000000001',ids[4],'ekonomika'); RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Nepovoleno' THEN RAISE; END IF; END;
 BEGIN EXECUTE format('SELECT public.practice_assign_students_to_workplace(%L,ARRAY[%L]::uuid[],current_date,current_date+7,false)','bb230300-0000-4000-8000-000000000004',ids[4]); RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Přiřazování žáků není dostupné' THEN RAISE; END IF; END;
 IF EXISTS(SELECT 1 FROM public.student_practice_fields) THEN RAISE EXCEPTION 'Demo čte obory'; END IF;
 RESET ROLE; PERFORM set_config('request.jwt.claim.sub','',true); SET LOCAL ROLE anon;
 BEGIN EXECUTE 'SELECT public.practice_assign_student_fields(gen_random_uuid(),ARRAY[gen_random_uuid()],''ekonomika'')'; RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'permission denied%' THEN RAISE; END IF; END;
 BEGIN EXECUTE 'SELECT public.practice_assign_students_to_workplace(gen_random_uuid(),ARRAY[gen_random_uuid()],current_date,current_date,false)'; RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'permission denied%' THEN RAISE; END IF; END;
 BEGIN EXECUTE 'SELECT count(*) FROM public.student_practice_fields'; RAISE EXCEPTION 'TEST neoprávněný průchod'; EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'permission denied%' THEN RAISE; END IF; END;
 RESET ROLE;
END $$;
ROLLBACK;
