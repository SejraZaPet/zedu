BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; u uuid:='11d2b1b8-b1f3-4642-8914-d86de618d80b'; other_u uuid:='271b366a-e0b7-4af5-bde9-79fde8281a8d'; a uuid:='47361534-81db-4e6a-87e6-b710b29a1d76'; b uuid:='d7f604fc-c6dd-4515-bbaa-ad55d4b43b20'; c uuid:='c630a9d0-5a01-40a5-9f55-4d6ef152ff04'; r uuid; company uuid; w uuid; v jsonb; n integer;
BEGIN
 INSERT INTO public.class_practice_fields(class_id,school_id,field_key,updated_by) VALUES(a,s,'hotelnictvi',u),(b,s,'ekonomika',u),(c,s,'podnikani',u);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,field_key,valid_from,granted_by) VALUES(s,u,'practice_lead','hotelnictvi',current_date-1,u),(s,other_u,'practice_lead','hotelnictvi',current_date-1,u);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,field_key,valid_from,granted_by) VALUES(s,u,'practice_lead','ekonomika',current_date-1,u) RETURNING id INTO r;
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,class_id,valid_from,granted_by) VALUES(s,other_u,'class_teacher',a,current_date-1,u),(s,other_u,'class_teacher',b,current_date-1,u);
 BEGIN INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,class_id,valid_from,granted_by) VALUES(s,u,'class_teacher',a,current_date-1,u);RAISE EXCEPTION 'Druhý třídní prošel';EXCEPTION WHEN unique_violation THEN NULL;END;
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES(s,'[TEST MULTI ROLLBACK]',u) RETURNING id INTO company;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,company,'[TEST A]',ARRAY['hotelnictvi'],u),(s,company,'[TEST B]',ARRAY['ekonomika'],u),(s,company,'[TEST C]',ARRAY['podnikani'],u),(s,company,'[TEST MIXED]',ARRAY['hotelnictvi','podnikani'],u);
 PERFORM set_config('request.jwt.claim.sub',u::text,true);EXECUTE 'SET LOCAL ROLE authenticated';
 v:=public.my_practice_access();IF NOT (v->'managed_class_ids' @> jsonb_build_array(a,b)) OR v->'managed_class_ids' @> jsonb_build_array(c) THEN RAISE EXCEPTION 'Nesprávné víceoborové třídy %',v;END IF;
 IF jsonb_array_length(v->'lead_field_keys')<>2 THEN RAISE EXCEPTION 'Chybí oba obory';END IF;
 SELECT count(*) INTO n FROM public.practice_workplaces;IF n<>3 THEN RAISE EXCEPTION 'Víceoborová pracoviště %',n;END IF;
 EXECUTE 'RESET ROLE';UPDATE public.school_staff_roles SET valid_to=current_date-1 WHERE id=r;
 EXECUTE 'SET LOCAL ROLE authenticated';v:=public.my_practice_access();IF NOT (v->'managed_class_ids' @> jsonb_build_array(a)) OR v->'managed_class_ids' @> jsonb_build_array(b) THEN RAISE EXCEPTION 'Odebrání nezrušilo práva %',v;END IF;
 SELECT count(*) INTO n FROM public.practice_workplaces;IF n<>2 THEN RAISE EXCEPTION 'Odebrání oboru nezrušilo pracoviště';END IF;
 EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;
