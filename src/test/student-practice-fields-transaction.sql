-- Spouštět privilegovaně (např. přes nástroj pro SQL); v sandboxu psql chybí práva.
-- Transakční test oborů žáků; vše v ROLLBACK, žádná trvalá data.
BEGIN;
DO $$
DECLARE v_school uuid := '17840203-9bd6-47fc-97c3-726c4da82667'; v_cls uuid := '47361534-81db-4e6a-87e6-b710b29a1d76';
 v_lead uuid := '11d2b1b8-b1f3-4642-8914-d86de618d80b'; v_head uuid := '248bbb05-2211-4de2-99a4-e4c86e4e63da'; v_teacher uuid := '271b366a-e0b7-4af5-bde9-79fde8281a8d';
 v_outsider uuid := '8847c3d1-c460-4a43-a59e-456a0613ed6d'; v_demo uuid; s1 uuid; s2 uuid; n integer;
BEGIN
 SELECT teacher_user_id INTO v_demo FROM public.demo_pairs WHERE public.is_demo_user(teacher_user_id) LIMIT 1;
 SELECT user_id INTO s1 FROM public.class_members WHERE class_id=v_cls ORDER BY user_id LIMIT 1;
 SELECT user_id INTO s2 FROM public.class_members WHERE class_id=v_cls ORDER BY user_id OFFSET 1 LIMIT 1;
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(v_cls,v_school,'hotelnictvi',v_head);
 IF public.practice_student_field(v_cls,s1)<>'hotelnictvi' THEN RAISE EXCEPTION 'Jeden obor se nepřiřadil automaticky'; END IF;
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(v_cls,v_school,'ekonomika',v_head);
 IF public.practice_student_field(v_cls,s1) IS NOT NULL THEN RAISE EXCEPTION 'Víceoborová třída má automatický obor'; END IF;
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,field_key,valid_from,granted_by) VALUES(v_school,v_lead,'practice_lead','hotelnictvi',current_date-1,v_head);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,class_id,valid_from,granted_by) VALUES(v_school,v_teacher,'class_teacher',v_cls,current_date-1,v_head);
 INSERT INTO public.school_leadership_delegates(school_id,user_id,granted_by) VALUES(v_school,v_head,v_head) ON CONFLICT DO NOTHING;
 -- třídní přiřadí oba žáky do ekonomiky
 PERFORM set_config('request.jwt.claim.sub',v_teacher::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
 n := public.practice_assign_student_fields(v_cls,ARRAY[s1,s2],'ekonomika'); IF n<>2 THEN RAISE EXCEPTION 'Třídní nepřiřadil (%).',n; END IF;
 BEGIN INSERT INTO public.student_practice_fields(class_id,student_id,school_id,field_key,assigned_by) VALUES(v_cls,v_outsider,v_school,'ekonomika',v_teacher); RAISE EXCEPTION 'TEST: přímý zápis prošel'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.practice_assign_student_fields(v_cls,ARRAY[v_outsider],'ekonomika'); RAISE EXCEPTION 'TEST: žák mimo třídu'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Někteří žáci nejsou ve třídě' THEN RAISE; END IF; END;
 BEGIN PERFORM public.practice_assign_student_fields(v_cls,ARRAY[s1],'podnikani'); RAISE EXCEPTION 'TEST: cizí obor'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Obor nepatří ke třídě' THEN RAISE; END IF; END;
 -- vedoucí OV hotelnictví nevidí žáky ekonomiky a nesmí je přeřadit
 EXECUTE 'RESET ROLE'; PERFORM set_config('request.jwt.claim.sub',v_lead::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.student_practice_fields WHERE class_id=v_cls; IF n<>0 THEN RAISE EXCEPTION 'Vedoucí OV vidí cizí obor'; END IF;
 BEGIN PERFORM public.practice_assign_student_fields(v_cls,ARRAY[s1],'hotelnictvi'); RAISE EXCEPTION 'TEST: vedoucí přeřadil'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Žáky jiného oboru může přeřadit jen vedení nebo třídní' THEN RAISE; END IF; END;
 BEGIN PERFORM public.practice_assign_student_fields(v_cls,ARRAY[s1],'ekonomika'); RAISE EXCEPTION 'TEST: vedoucí do cizího oboru'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Nemáte oprávnění přiřazovat do tohoto oboru' THEN RAISE; END IF; END;
 -- vedení přeřadí s1 do hotelnictví → vedoucí vidí jen s1; historie 3 záznamy
 EXECUTE 'RESET ROLE'; PERFORM set_config('request.jwt.claim.sub',v_head::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
 n := public.practice_assign_student_fields(v_cls,ARRAY[s1],'hotelnictvi'); IF n<>1 THEN RAISE EXCEPTION 'Vedení nepřeřadilo'; END IF;
 SELECT count(*) INTO n FROM public.student_practice_field_history WHERE class_id=v_cls; IF n<>3 THEN RAISE EXCEPTION 'Historie má % záznamů',n; END IF;
 EXECUTE 'RESET ROLE'; PERFORM set_config('request.jwt.claim.sub',v_lead::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.student_practice_fields WHERE class_id=v_cls; IF n<>1 THEN RAISE EXCEPTION 'Vedoucí OV nevidí svého žáka'; END IF;
 IF NOT public.practice_is_lead_for_student(v_cls,s1,v_lead) OR public.practice_is_lead_for_student(v_cls,s2,v_lead) THEN RAISE EXCEPTION 'practice_is_lead_for_student'; END IF;
 -- žák vidí jen sebe
 EXECUTE 'RESET ROLE'; PERFORM set_config('request.jwt.claim.sub',s2::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.student_practice_fields; IF n<>1 THEN RAISE EXCEPTION 'Žák vidí % řádků',n; END IF;
 -- demo nic
 IF v_demo IS NOT NULL THEN EXECUTE 'RESET ROLE'; PERFORM set_config('request.jwt.claim.sub',v_demo::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO n FROM public.student_practice_fields; IF n<>0 THEN RAISE EXCEPTION 'Demo vidí data'; END IF;
  BEGIN PERFORM public.practice_assign_student_fields(v_cls,ARRAY[s1],'ekonomika'); RAISE EXCEPTION 'TEST: demo zapsalo'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Nepovoleno' THEN RAISE; END IF; END; END IF;
 -- anon nic
 EXECUTE 'RESET ROLE'; PERFORM set_config('request.jwt.claim.sub','',true); EXECUTE 'SET LOCAL ROLE anon';
 BEGIN SELECT count(*) INTO n FROM public.student_practice_fields; RAISE EXCEPTION 'TEST: anon čte'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.practice_assign_student_fields(v_cls,ARRAY[s1],'ekonomika'); RAISE EXCEPTION 'TEST: anon zapsal'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 -- obor s žáky nelze odebrat
 EXECUTE 'RESET ROLE';
 BEGIN DELETE FROM public.class_practice_fields WHERE class_id=v_cls AND field_key='hotelnictvi'; RAISE EXCEPTION 'TEST: obor se žáky smazán'; EXCEPTION WHEN foreign_key_violation THEN NULL; WHEN raise_exception THEN IF SQLERRM LIKE 'TEST:%' THEN RAISE; END IF; END;
 RAISE NOTICE 'student-practice-fields OK';
END $$;
ROLLBACK;
