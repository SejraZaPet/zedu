-- Privileged runner only. Real IDs are references; every fixture is rolled back.
BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667';cl uuid:='d7f604fc-c6dd-4515-bbaa-ad55d4b43b20';u uuid:='7f976eb2-9dfd-4a85-a84d-a50b86ab31ef';lead uuid:='11d2b1b8-b1f3-4642-8914-d86de618d80b';c uuid;site uuid;p uuid;w uuid:=gen_random_uuid();dt date:=(now() AT TIME ZONE 'Europe/Prague')::date;rejected boolean:=false;
BEGIN
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(cl,s,'hotelnictvi',lead);
 INSERT INTO public.class_practice_periods(school_id,class_id,valid_from,valid_to,created_by) VALUES(s,cl,dt-7,dt+14,lead);
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES(s,'[AUDIT DAY]',lead) RETURNING id INTO c;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,c,'[SITE]',ARRAY['hotelnictvi'],lead) RETURNING id INTO site;
 INSERT INTO public.practice_placements(school_id,class_id,student_id,workplace_id,valid_from,valid_to,created_by) VALUES(s,cl,u,site,dt-7,dt+14,lead) RETURNING id INTO p;
 -- Exclude today's weekday so the test remains repeatable on any date.
 INSERT INTO public.practice_rotation_presets(school_id,class_id,valid_from,valid_to,weekdays,created_by) VALUES(s,cl,dt-7,dt+14,ARRAY[(extract(isodow FROM dt)::int%7)+1],lead);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 INSERT INTO public.practice_diary_weeks(id,school_id,class_id,student_id,placement_id,week_start) VALUES(w,s,cl,u,p,dt-(extract(isodow FROM dt)::int-1));
 BEGIN INSERT INTO public.practice_diary_entries(week_id,student_id,work_date,time_from,time_to) VALUES(w,u,dt,'07:00','09:00');EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Den je mimo turnus praxe nebo připadá na státní svátek' THEN RAISE;END IF;rejected:=true;END;
 IF NOT rejected THEN RAISE EXCEPTION 'Off-turnus accepted';END IF;
 EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;
