-- Třída se dvěma obory: vedoucí A i B spravují, vedoucí C ne. Vše v ROLLBACK.
BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; ua uuid:='11d2b1b8-b1f3-4642-8914-d86de618d80b'; ub uuid:='271b366a-e0b7-4af5-bde9-79fde8281a8d'; uc uuid:='27cf3d2c-5fc2-4faf-b930-c7684401c517';
 a uuid:='47361534-81db-4e6a-87e6-b710b29a1d76'; st uuid:='4fbc5d51-172e-434a-a980-b52932f2bd9a'; v jsonb; n int; company uuid; w uuid;
BEGIN
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(a,s,'hotelnictvi',ua),(a,s,'ekonomika',ua);
 BEGIN INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(a,s,'ekonomika',ua); RAISE EXCEPTION 'Duplicitní obor prošel'; EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(a,s,'sladek',ua); RAISE EXCEPTION 'Neplatný obor prošel'; EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,field_key,valid_from,granted_by) VALUES(s,ua,'practice_lead','hotelnictvi',current_date-1,ua),(s,ub,'practice_lead','ekonomika',current_date-1,ua),(s,uc,'practice_lead','podnikani',current_date-1,ua);
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF NOT public.is_practice_lead_for_class(a,ua) OR NOT public.is_practice_lead_for_class(a,ub) OR public.is_practice_lead_for_class(a,uc) THEN RAISE EXCEPTION 'Vedoucí podle oborů nesedí'; END IF;
 EXECUTE 'RESET ROLE';
 INSERT INTO public.class_practice_periods(class_id,school_id,valid_from,created_by) VALUES(a,s,current_date-1,ua);
 INSERT INTO public.student_practice_overrides(class_id,school_id,student_id,mode,valid_from,created_by) VALUES(a,s,st,'exclude',current_date,ua);
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF NOT public.practice_class_active(a,current_date) THEN RAISE EXCEPTION 'Třída s více obory není aktivní'; END IF;
 IF public.practice_student_active(st,a,current_date) THEN RAISE EXCEPTION 'Výjimka exclude nefunguje'; END IF;
 EXECUTE 'RESET ROLE';
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES(s,'[TEST MULTIFIELD ROLLBACK]',ua) RETURNING id INTO company;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,company,'[TEST EKO]',ARRAY['ekonomika'],ua) RETURNING id INTO w;
 INSERT INTO public.practice_placements(school_id,class_id,student_id,workplace_id,valid_from,valid_to,created_by) VALUES(s,a,st,w,current_date,current_date+5,ua);
 FOREACH v IN ARRAY ARRAY[to_jsonb(ua),to_jsonb(ub)] LOOP
  PERFORM set_config('request.jwt.claim.sub',v#>>'{}',true); EXECUTE 'SET LOCAL ROLE authenticated';
  IF jsonb_array_length(public.my_practice_access()->'managed_class_ids')<>1 THEN RAISE EXCEPTION 'managed_class_ids má duplicity nebo chybí %',public.my_practice_access(); END IF;
  SELECT count(*) INTO n FROM public.class_practice_fields WHERE class_id=a; IF n<>2 THEN RAISE EXCEPTION 'Vedoucí nevidí oba obory %',n; END IF;
  EXECUTE 'RESET ROLE';
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub',uc::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
 IF public.my_practice_access()->'managed_class_ids' @> jsonb_build_array(a) THEN RAISE EXCEPTION 'Vedoucí C spravuje třídu'; END IF;
 SELECT count(*) INTO n FROM public.class_practice_fields WHERE class_id=a; IF n<>0 THEN RAISE EXCEPTION 'Vedoucí C vidí obory'; END IF;
 EXECUTE 'RESET ROLE';
 BEGIN
  DELETE FROM public.class_practice_fields WHERE class_id=a AND field_key='ekonomika';
  RAISE EXCEPTION 'Guard povolil odebrání navázaného oboru';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM NOT LIKE 'K oboru existují přiřazení%' THEN RAISE; END IF;
 END;
 DELETE FROM public.class_practice_fields WHERE class_id=a AND field_key='hotelnictvi';
 SELECT count(*) INTO n FROM public.class_practice_fields WHERE class_id=a; IF n<>1 THEN RAISE EXCEPTION 'Odebrání smazalo i jiný obor'; END IF;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF public.is_practice_lead_for_class(a,ua) OR NOT public.is_practice_lead_for_class(a,ub) THEN RAISE EXCEPTION 'Po odebrání oboru nesedí práva'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE EXCEPTION 'TEST_OK_ROLLBACK'; -- úspěch; výjimka vynutí ROLLBACK
END $$;
ROLLBACK;
