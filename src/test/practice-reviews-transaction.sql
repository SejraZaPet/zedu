-- All inserts are temporary; no existing rows are changed. Expected TEST_OK_ROLLBACK aborts the transaction.
BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667';cl uuid:='d7f604fc-c6dd-4515-bbaa-ad55d4b43b20';lead uuid:='11d2b1b8-b1f3-4642-8914-d86de618d80b';homeroom uuid:='271b366a-e0b7-4af5-bde9-79fde8281a8d';pupil uuid:='7f976eb2-9dfd-4a85-a84d-a50b86ab31ef';demo uuid:='75f66cb8-9fbb-4ba0-9e24-650598374219';c uuid;site uuid;p uuid;w uuid:=gen_random_uuid();r uuid:=gen_random_uuid();r2 uuid:=gen_random_uuid();n integer;bad_grade integer;
BEGIN
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(cl,s,'hotelnictvi',lead);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,field_key,valid_from,granted_by) VALUES(s,lead,'practice_lead','hotelnictvi',current_date-1,lead);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,class_id,valid_from,granted_by) VALUES(s,homeroom,'class_teacher',cl,current_date-1,lead);
 INSERT INTO public.class_practice_periods(class_id,school_id,valid_from,valid_to,created_by) VALUES(cl,s,current_date-7,current_date+14,lead);
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES(s,'[TEST REVIEW ROLLBACK]',lead) RETURNING id INTO c;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,c,'[TEST REVIEW SITE]',ARRAY['hotelnictvi'],lead) RETURNING id INTO site;
 INSERT INTO public.practice_placements(school_id,class_id,student_id,workplace_id,valid_from,valid_to,created_by) VALUES(s,cl,pupil,site,current_date-7,current_date+14,lead) RETURNING id INTO p;
 INSERT INTO public.practice_rotation_presets(school_id,class_id,valid_from,valid_to,weekdays,week_parity,fixed_block,created_by) VALUES(s,cl,current_date-7,current_date+14,ARRAY[1,2,3,4,5,6,7],'all',true,lead);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pupil,'role','authenticated')::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 INSERT INTO public.practice_diary_weeks(id,school_id,class_id,student_id,placement_id,week_start) VALUES(w,s,cl,pupil,p,current_date-(extract(isodow FROM current_date)::integer-1));
 INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,description) VALUES(w,pupil,current_date,'07:00','15:00','[TEST REVIEW DAY]');
 UPDATE public.practice_diary_weeks SET status='submitted' WHERE id=w;
 EXECUTE 'RESET ROLE';PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',lead,'role','authenticated')::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 INSERT INTO public.practice_week_reviews(id,week_id,grade,not_graded,evaluation,recorded_by) VALUES(r,w,NULL,true,'',lead);
 IF NOT EXISTS(SELECT 1 FROM public.practice_week_reviews WHERE id=r AND grade IS NULL AND not_graded AND evaluation='') THEN RAISE EXCEPTION 'TEST N without text rejected';END IF;
 FOR bad_grade IN SELECT grade FROM (VALUES(0),(6)) AS bad(grade) LOOP
  BEGIN INSERT INTO public.practice_week_reviews(week_id,grade,not_graded,evaluation,recorded_by) VALUES(w,bad_grade,false,'',lead);RAISE EXCEPTION 'TEST invalid grade accepted';EXCEPTION WHEN check_violation THEN NULL;END;
 END LOOP;
 BEGIN INSERT INTO public.practice_week_reviews(week_id,grade,not_graded,evaluation,recorded_by) VALUES(w,3,true,'',lead);RAISE EXCEPTION 'TEST both grade and N accepted';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN INSERT INTO public.practice_week_reviews(week_id,grade,not_graded,evaluation,recorded_by) VALUES(w,NULL,false,'',lead);RAISE EXCEPTION 'TEST missing choice accepted';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN INSERT INTO public.practice_week_reviews(week_id,previous_id,grade,evaluation,recorded_by) VALUES(w,r,1,'Výborná práce',lead);RAISE EXCEPTION 'TEST missing note accepted';EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Oprava závazné známky vyžaduje poznámku' THEN RAISE;END IF;END;
 INSERT INTO public.practice_week_reviews(id,week_id,previous_id,grade,evaluation,correction_note,recorded_by) VALUES(r2,w,r,1,'','Oprava zápisu známky',lead);
 SELECT count(*) INTO n FROM public.practice_week_reviews WHERE week_id=w;IF n<>2 THEN RAISE EXCEPTION 'TEST history missing';END IF;
 BEGIN INSERT INTO public.practice_week_reviews(week_id,previous_id,grade,evaluation,correction_note,recorded_by) VALUES(w,r,3,'Text','Stale',lead);RAISE EXCEPTION 'TEST stale revision accepted';EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Hodnocení se mezitím změnilo. Obnovte přehled' THEN RAISE;END IF;END;
 BEGIN UPDATE public.practice_week_reviews SET grade=4 WHERE id=r;RAISE EXCEPTION 'TEST update allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN DELETE FROM public.practice_week_reviews WHERE id=r;RAISE EXCEPTION 'TEST delete allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF NOT EXISTS(SELECT 1 FROM public.my_practice_review_queue(current_date-10,current_date+1) q WHERE q.week_id=w AND q.reviewed AND NOT q.overdue) THEN RAISE EXCEPTION 'TEST queue wrong';END IF;
 EXECUTE 'RESET ROLE';PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pupil,'role','authenticated')::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.practice_week_reviews WHERE week_id=w;IF n<>2 THEN RAISE EXCEPTION 'TEST student cannot read own review';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_week_reviews WHERE id=r AND not_graded AND evaluation='') THEN RAISE EXCEPTION 'TEST student cannot read N history';END IF;
 BEGIN INSERT INTO public.practice_week_reviews(week_id,previous_id,grade,evaluation,correction_note,recorded_by) VALUES(w,r2,5,'Fake','Fake',pupil);RAISE EXCEPTION 'TEST student wrote review';EXCEPTION WHEN insufficient_privilege THEN NULL;WHEN raise_exception THEN IF SQLERRM<>'Hodnocení smí zapsat pouze správce aktivní praxe za pracoviště' THEN RAISE;END IF;END;
 EXECUTE 'RESET ROLE';PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',homeroom,'role','authenticated')::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.practice_week_reviews WHERE week_id=w;IF n<>0 THEN RAISE EXCEPTION 'TEST homeroom sees grade';END IF;
 IF EXISTS(SELECT 1 FROM public.my_practice_review_queue(current_date-10,current_date+1) WHERE week_id=w) THEN RAISE EXCEPTION 'TEST homeroom sees review queue';END IF;
 EXECUTE 'RESET ROLE';PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',demo,'role','authenticated')::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.practice_week_reviews WHERE week_id=w;IF n<>0 THEN RAISE EXCEPTION 'TEST demo sees reviews';END IF;
 EXECUTE 'RESET ROLE';EXECUTE 'SET LOCAL ROLE anon';BEGIN PERFORM 1 FROM public.practice_week_reviews;RAISE EXCEPTION 'TEST anon sees reviews';EXCEPTION WHEN insufficient_privilege THEN NULL;END;EXECUTE 'RESET ROLE';
 RAISE EXCEPTION 'TEST_OK_ROLLBACK';
END $$;
ROLLBACK;
