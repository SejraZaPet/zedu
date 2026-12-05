-- Actual Cloud DB only. New identifiable fixture rows; existing profiles/v_school/module are READ ONLY.
-- No auth accounts, notifications, e-mails, DDL or changes of existing rows.
BEGIN;
DO $$DECLARE v_school uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; actor uuid; ids uuid[]; d date:=current_date; BEGIN
 SELECT user_id INTO actor FROM public.user_roles WHERE role='admin' AND NOT public.is_demo_user(user_id) ORDER BY user_id LIMIT 1;
 SELECT array_agg(id ORDER BY id) INTO ids FROM (SELECT p.id FROM public.profiles p WHERE p.school_id=v_school AND NOT public.is_demo_user(p.id) AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=p.id AND r.role='user') AND NOT EXISTS(SELECT 1 FROM public.preview_students ps WHERE ps.student_id=p.id) AND NOT EXISTS(SELECT 1 FROM public.practice_placements a WHERE a.student_id=p.id AND a.ended_at IS NULL) ORDER BY p.id LIMIT 151)x;
 IF actor IS NULL OR cardinality(ids)<>151 THEN RAISE EXCEPTION 'Safe test identities unavailable'; END IF;
 PERFORM set_config('practice.qa_actor',actor::text,true); PERFORM set_config('practice.qa_students',ids::text,true); PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 INSERT INTO public.classes(id,name,school_id) VALUES('aa124125-0000-4000-8000-000000000001','QA-ACTIVATION-ROLLBACK',v_school);
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key) VALUES('aa124125-0000-4000-8000-000000000001',v_school,'hotelnictvi');
 INSERT INTO public.class_members(class_id,user_id) SELECT 'aa124125-0000-4000-8000-000000000001',unnest(ids);
 INSERT INTO public.class_practice_periods(class_id,school_id,valid_from,valid_to,created_by) VALUES('aa124125-0000-4000-8000-000000000001',v_school,d-7,d+30,actor);
 INSERT INTO public.practice_rotation_presets(school_id,class_id,valid_from,valid_to,created_by,weekdays) VALUES(v_school,'aa124125-0000-4000-8000-000000000001',d-7,d+30,actor,ARRAY[1,2,3,4,5]);
 INSERT INTO public.practice_companies(id,school_id,name,created_by) VALUES('aa124125-0000-4000-8000-000000000002',v_school,'QA-ACTIVATION-ROLLBACK',actor);
 INSERT INTO public.practice_workplaces(id,school_id,company_id,name,field_keys,created_by) VALUES('aa124125-0000-4000-8000-000000000003',v_school,'aa124125-0000-4000-8000-000000000002','QA-A',ARRAY['hotelnictvi'],actor),('aa124125-0000-4000-8000-000000000004',v_school,'aa124125-0000-4000-8000-000000000002','QA-B',ARRAY['hotelnictvi'],actor);
END $$;
SET LOCAL ROLE authenticated;
DO $$DECLARE ids uuid[]:=current_setting('practice.qa_students')::uuid[]; n int; cid uuid; BEGIN
 n:=public.practice_assign_students_to_workplace('aa124125-0000-4000-8000-000000000003',ids[1:150],current_date-7,current_date+30,false);
 IF n<>150 THEN RAISE EXCEPTION '150 batch failed'; END IF;
 n:=public.practice_assign_students_to_workplace('aa124125-0000-4000-8000-000000000004',ids[151:151],current_date-7,current_date+30,false);
 IF n<>1 THEN RAISE EXCEPTION 'B assignment failed'; END IF;
 cid:=public.save_employer_contact('aa124125-0000-4000-8000-000000000002','company','{"contact_email":"qa@example.invalid"}',false,'corporate');
 cid:=public.save_employer_contact('aa124125-0000-4000-8000-000000000003','workplace','{"contact_phone":"123456789"}',true,'person');
 IF public.practice_invitation_contact_email('aa124125-0000-4000-8000-000000000003')<>'qa@example.invalid' THEN RAISE EXCEPTION 'company fallback failed'; END IF;
 cid:=public.save_employer_contact('aa124125-0000-4000-8000-000000000003','workplace','{"contact_email":"site@example.invalid"}',true,'person');
 IF public.practice_invitation_contact_email('aa124125-0000-4000-8000-000000000003')<>'site@example.invalid' THEN RAISE EXCEPTION 'site primary failed'; END IF;
 IF (SELECT count(*) FROM public.practice_employer_contacts WHERE workplace_id='aa124125-0000-4000-8000-000000000003' AND is_primary AND ended_at IS NULL)<>1 THEN RAISE EXCEPTION 'primary uniqueness failed'; END IF;
END $$;
RESET ROLE;
DO $$DECLARE ids uuid[]:=current_setting('practice.qa_students')::uuid[]; aid uuid; bid uuid; wd date:=current_date-1; BEGIN
 IF (SELECT count(*) FROM public.practice_placements WHERE workplace_id='aa124125-0000-4000-8000-000000000003')<>150 THEN RAISE EXCEPTION '150 readback failed'; END IF;
 SELECT id INTO aid FROM public.practice_placements WHERE workplace_id='aa124125-0000-4000-8000-000000000003' AND student_id=ids[1];
 SELECT id INTO bid FROM public.practice_placements WHERE workplace_id='aa124125-0000-4000-8000-000000000004' AND student_id=ids[151];
 INSERT INTO public.practice_diary_weeks(id,school_id,class_id,student_id,placement_id,week_start) VALUES('aa124125-0000-4000-8000-000000000005','17840203-9bd6-47fc-97c3-726c4da82667','aa124125-0000-4000-8000-000000000001',ids[1],aid,wd-(extract(isodow FROM wd)::int-1)),('aa124125-0000-4000-8000-000000000006','17840203-9bd6-47fc-97c3-726c4da82667','aa124125-0000-4000-8000-000000000001',ids[151],bid,wd-(extract(isodow FROM wd)::int-1));
 INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,description) VALUES('aa124125-0000-4000-8000-000000000005',ids[1],wd,'08:00','12:00','QA rollback'),('aa124125-0000-4000-8000-000000000006',ids[151],wd,'08:00','12:00','QA rollback');
 PERFORM set_config('request.jwt.claim.sub',ids[1]::text,true);
 UPDATE public.practice_diary_weeks SET status='submitted' WHERE id='aa124125-0000-4000-8000-000000000005';
 PERFORM set_config('request.jwt.claim.sub',ids[151]::text,true);
 UPDATE public.practice_diary_weeks SET status='submitted' WHERE id='aa124125-0000-4000-8000-000000000006';
END $$;
SET LOCAL ROLE service_role;
DO $$DECLARE r jsonb; ids uuid[]:=current_setting('practice.qa_students')::uuid[]; actor uuid:=current_setting('practice.qa_actor')::uuid; i int; BEGIN
 r:=public.practice_portal_command('generate',jsonb_build_object('workplace_id','aa124125-0000-4000-8000-000000000003','actor_id',actor,'token_hash',repeat('a',64),'pin_hash',repeat('b',64)));
 IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'generate failed'; END IF;
 FOR i IN 1..5 LOOP r:=public.practice_portal_command('login',jsonb_build_object('token_hash',repeat('a',64),'pin_hash',repeat('c',64),'session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64))); IF r->>'ok'<>'false' THEN RAISE EXCEPTION 'bad PIN accepted'; END IF; END LOOP;
 r:=public.practice_portal_command('login',jsonb_build_object('token_hash',repeat('a',64),'pin_hash',repeat('b',64),'session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64)));
 IF r->>'ok'<>'false' THEN RAISE EXCEPTION 'locked PIN accepted'; END IF;
 UPDATE public.practice_portal_pin_attempts SET locked_until=now()-interval '1 second' WHERE token_hash=repeat('a',64);
 r:=public.practice_portal_command('login',jsonb_build_object('token_hash',repeat('a',64),'pin_hash',repeat('b',64),'session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64)));
 IF r->>'ok'<>'true' THEN RAISE EXCEPTION 'PIN failed'; END IF;
 r:=public.practice_portal_command('students',jsonb_build_object('session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64)));
 IF jsonb_array_length(r->'students')<>150 OR EXISTS(SELECT 1 FROM jsonb_array_elements(r->'students') x WHERE (x->>'id')::uuid=ids[151]) THEN RAISE EXCEPTION 'A/B isolation failed'; END IF;
 r:=public.practice_portal_command('weeks',jsonb_build_object('session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64),'student_id',ids[151]));
 IF jsonb_array_length(r->'weeks')<>0 THEN RAISE EXCEPTION 'B weeks leaked'; END IF;
 r:=public.practice_portal_command('confirm',jsonb_build_object('session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64),'week_id','aa124125-0000-4000-8000-000000000006','grade',1,'evaluation','QA','responsible_name','QA osoba','confirmed_hours',4));
 IF r->>'ok'<>'false' THEN RAISE EXCEPTION 'B confirmed'; END IF;
 r:=public.practice_portal_command('confirm',jsonb_build_object('session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64),'week_id','aa124125-0000-4000-8000-000000000005','grade',1,'evaluation','QA','responsible_name','QA osoba','confirmed_hours',4));
 IF r->>'ok'<>'true' OR (r->'confirmation'->>'confirmed_hours')::numeric<>4 THEN RAISE EXCEPTION 'hours confirmation failed'; END IF;
 r:=public.practice_portal_command('confirm',jsonb_build_object('session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64),'week_id','aa124125-0000-4000-8000-000000000005','grade',1,'evaluation','QA','responsible_name','QA osoba','confirmed_hours',4));
 IF r->>'ok'<>'false' THEN RAISE EXCEPTION 'replay accepted'; END IF;
 r:=public.practice_portal_command('revoke',jsonb_build_object('workplace_id','aa124125-0000-4000-8000-000000000003','actor_id',actor));
 r:=public.practice_portal_command('students',jsonb_build_object('session_id','aa124125-0000-4000-8000-000000000007','nonce_hash',repeat('d',64)));
 IF r->>'ok'<>'false' THEN RAISE EXCEPTION 'revocation failed'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$BEGIN
 BEGIN PERFORM public.practice_portal_command('students','{}'); RAISE EXCEPTION 'anon RPC'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM * FROM public.practice_portal_access; RAISE EXCEPTION 'anon table'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.practice_workplace_student_data('17840203-9bd6-47fc-97c3-726c4da82667'); RAISE EXCEPTION 'anon roster'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$BEGIN
 BEGIN PERFORM public.practice_portal_command('students','{}'); RAISE EXCEPTION 'authenticated RPC'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM * FROM public.practice_portal_access; RAISE EXCEPTION 'authenticated table'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
