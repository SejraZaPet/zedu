-- Privileged connection only. Real fixtures are read-only; every added row is rolled back.
BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; cl uuid:='d7f604fc-c6dd-4515-bbaa-ad55d4b43b20'; lead uuid:='11d2b1b8-b1f3-4642-8914-d86de618d80b'; pupil uuid:='7f976eb2-9dfd-4a85-a84d-a50b86ab31ef';
 c uuid; site uuid; placement uuid; w uuid:=gen_random_uuid(); w2 uuid:=gen_random_uuid(); e uuid; a uuid; sid uuid:=gen_random_uuid(); nonce text:=repeat('b',64); result jsonb; week_start date:=current_date-(extract(isodow FROM current_date)::integer-1);
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.school_modules WHERE school_id=s AND module='practice_diary') THEN
  INSERT INTO public.school_modules(school_id,module,enabled,updated_by) VALUES(s,'practice_diary',true,lead);
 END IF;
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(cl,s,'hotelnictvi',lead);
 INSERT INTO public.class_practice_periods(school_id,class_id,valid_from,valid_to,created_by) VALUES(s,cl,current_date-7,current_date+14,lead);
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES(s,'[TEST N ROLLBACK]',lead) RETURNING id INTO c;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,c,'[TEST N SITE]',ARRAY['hotelnictvi'],lead) RETURNING id INTO site;
 INSERT INTO public.practice_placements(school_id,class_id,student_id,workplace_id,valid_from,valid_to,created_by) VALUES(s,cl,pupil,site,current_date-7,current_date+14,lead) RETURNING id INTO placement;
 INSERT INTO public.practice_rotation_presets(school_id,class_id,valid_from,valid_to,weekdays,week_parity,fixed_block,created_by) VALUES(s,cl,current_date-7,current_date+14,ARRAY[1,2,3,4,5,6,7],'all',true,lead);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pupil,'role','authenticated')::text,true);
 INSERT INTO public.practice_diary_weeks(id,school_id,class_id,student_id,placement_id,week_start) VALUES(w,s,cl,pupil,placement,week_start);
 INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,description) VALUES(w,pupil,current_date,'07:30','11:30','[TEST N WORK]') RETURNING id INTO e;
 INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,description,absent) VALUES(w,pupil,current_date-1,'00:00','00:00','[TEST N ABSENT]',true) RETURNING id INTO a;
 IF NOT EXISTS(SELECT 1 FROM public.practice_diary_entries WHERE id=a AND hours=0 AND absent) THEN RAISE EXCEPTION 'Nepřítomnost nemá nula hodin'; END IF;
 BEGIN INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to) VALUES(w,pupil,current_date-1,'07:00','15:00'); RAISE EXCEPTION 'TEST práce k nepřítomnosti prošla'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Nepřítomnost nelze kombinovat s jiným zápisem ve stejný den' THEN RAISE; END IF; END;
 BEGIN INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,absent) VALUES(w,pupil,current_date,'00:00','00:00',true); RAISE EXCEPTION 'TEST nepřítomnost k práci prošla'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Nepřítomnost nelze kombinovat s jiným zápisem ve stejný den' THEN RAISE; END IF; END;
 BEGIN INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,absent) VALUES(w,pupil,week_start+2,'07:00','15:00',true); RAISE EXCEPTION 'TEST neplatný čas nepřítomnosti prošel'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to) VALUES(w,pupil,current_date,'11:00','12:00'); RAISE EXCEPTION 'TEST překryv prošel'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Časy zápisů se překrývají' THEN RAISE; END IF; END;
 -- This restricted connection cannot UPDATE weeks; submission/confirm commands stay outside this runtime check.
 INSERT INTO public.practice_diary_weeks(id,school_id,class_id,student_id,placement_id,week_start) VALUES(w2,s,cl,pupil,placement,week_start+7);
 INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,description,absent)
 SELECT w2,pupil,week_start+7+day_offset,'00:00','00:00','[TEST N ALL ABSENT]',true FROM generate_series(0,6) AS day_offset;
 INSERT INTO public.practice_portal_access(workplace_id,token_hash,pin_hash,created_by) VALUES(site,repeat('c',64),repeat('d',64),lead);
 INSERT INTO public.practice_portal_sessions(id,access_id,nonce_hash) SELECT sid,id,nonce FROM public.practice_portal_access WHERE workplace_id=site;
 INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,not_graded,evaluation,responsible_name,confirmed_hours)
 SELECT w2,id,sid,NULL,true,'','Test Osoba',0 FROM public.practice_portal_access WHERE workplace_id=site;
 IF NOT EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id=w2 AND confirmed_hours=0 AND grade IS NULL AND not_graded AND evaluation='') THEN RAISE EXCEPTION 'Potvrzení N bez textu se neuložilo'; END IF;
 BEGIN INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,not_graded,evaluation,responsible_name,confirmed_hours) SELECT w2,id,sid,0,false,'','Test Osoba',0 FROM public.practice_portal_access WHERE workplace_id=site;RAISE EXCEPTION 'Známka 0 prošla';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,not_graded,evaluation,responsible_name,confirmed_hours) SELECT w2,id,sid,6,false,'','Test Osoba',0 FROM public.practice_portal_access WHERE workplace_id=site;RAISE EXCEPTION 'Známka 6 prošla';EXCEPTION WHEN check_violation THEN NULL;END;
 BEGIN INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,not_graded,evaluation,responsible_name,confirmed_hours) SELECT w2,id,sid,3,true,'','Test Osoba',0 FROM public.practice_portal_access WHERE workplace_id=site;RAISE EXCEPTION 'Kombinace známky a N prošla';EXCEPTION WHEN check_violation THEN NULL;END;
END $$;
ROLLBACK;
