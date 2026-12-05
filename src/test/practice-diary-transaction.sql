-- Privileged connection only. Read-only real fixtures; all added data is rolled back.
BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; cl uuid:='d7f604fc-c6dd-4515-bbaa-ad55d4b43b20'; lead uuid:='11d2b1b8-b1f3-4642-8914-d86de618d80b'; pupil uuid:='7f976eb2-9dfd-4a85-a84d-a50b86ab31ef'; c uuid; site uuid; placement uuid; w uuid:=gen_random_uuid(); e uuid; n integer;
BEGIN
 -- Never update a real module; reuse it read-only when present.
 IF NOT EXISTS(SELECT 1 FROM public.school_modules WHERE school_id=s AND module='practice_diary') THEN
 INSERT INTO public.school_modules(school_id,module,enabled,updated_by) VALUES(s,'practice_diary',true,lead); END IF;
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(cl,s,'hotelnictvi',lead);
 INSERT INTO public.class_practice_periods(school_id,class_id,valid_from,valid_to,created_by) VALUES(s,cl,current_date-7,current_date+14,lead);
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES(s,'[TEST F4 ROLLBACK]',lead) RETURNING id INTO c;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,c,'[TEST F4 SITE]',ARRAY['hotelnictvi'],lead) RETURNING id INTO site;
 INSERT INTO public.practice_placements(school_id,class_id,student_id,workplace_id,valid_from,valid_to,created_by) VALUES(s,cl,pupil,site,current_date-7,current_date+14,lead) RETURNING id INTO placement;
 INSERT INTO public.practice_rotation_presets(school_id,class_id,valid_from,valid_to,weekdays,week_parity,fixed_block,created_by) VALUES(s,cl,current_date-7,current_date+14,ARRAY[1,2,3,4,5,6,7],'all',true,lead);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',pupil,'role','authenticated')::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 INSERT INTO public.practice_diary_weeks(id,school_id,class_id,student_id,placement_id,week_start) VALUES(w,s,cl,pupil,placement,current_date-(extract(isodow FROM current_date)::integer-1));
 IF NOT EXISTS(SELECT 1 FROM public.practice_diary_weeks WHERE id=w) THEN RAISE EXCEPTION 'Týden nelze přečíst';END IF;
 INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to,description) VALUES(w,pupil,current_date,'07:30','11:30','[TEST F4 TEXT]') RETURNING id INTO e;
 IF NOT EXISTS(SELECT 1 FROM public.practice_diary_entries WHERE id=e AND hours=4) THEN RAISE EXCEPTION 'Hodiny se nedopočítaly'; END IF;
 BEGIN INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to) VALUES(w,pupil,current_date,'11:00','12:00'); RAISE EXCEPTION 'TEST překryv prošel'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Časy zápisů se překrývají' THEN RAISE; END IF; END;
 INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to) VALUES(w,pupil,current_date,'11:30','15:30');
 UPDATE public.practice_diary_weeks SET status='submitted' WHERE id=w;
 IF NOT EXISTS(SELECT 1 FROM public.practice_diary_weeks WHERE id=w AND status='submitted') THEN RAISE EXCEPTION 'Odeslání neprošlo'; END IF;
 UPDATE public.practice_diary_entries SET description='[TEST LOCK]' WHERE id=e; GET DIAGNOSTICS n=ROW_COUNT;IF n<>0 THEN RAISE EXCEPTION 'Zamčený zápis se změnil'; END IF;
 EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;
