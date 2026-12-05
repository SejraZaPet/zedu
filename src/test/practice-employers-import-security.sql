-- Privileged transactional runner only. Never run without the final ROLLBACK.
BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; u uuid:='248bbb05-2211-4de2-99a4-e4c86e4e63da';
 v text; k text; ids uuid[]; rejected boolean; good jsonb; bad jsonb;
BEGIN
 INSERT INTO public.school_leadership_delegates(school_id,user_id,granted_by) VALUES(s,u,u);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 good:=jsonb_build_object('company_name','[TEST] Atomic','name','[TEST] valid','field_keys',jsonb_build_array('hotelnictvi'));
 FOREACH k IN ARRAY ARRAY['company_name','company_address','name','address'] LOOP
  FOREACH v IN ARRAY ARRAY['=1+1','+SUM(1)','-1+1','@SUM(1)','  =1+1',E'\t@SUM(1)'] LOOP
   rejected:=false;
   BEGIN
    bad:=jsonb_set(good,ARRAY[k],to_jsonb(v));
    ids:=public.import_practice_workplaces(s,jsonb_build_array(good,bad));
   EXCEPTION WHEN raise_exception THEN
    IF SQLERRM<>'Buňky začínající =, +, - nebo @ nejsou povoleny; vložte prostý text bez vzorců.' THEN RAISE;END IF;
    rejected:=true;
   END;
   IF NOT rejected THEN RAISE EXCEPTION 'Formula accepted % %',k,v;END IF;
   IF EXISTS(SELECT 1 FROM public.practice_companies) OR EXISTS(SELECT 1 FROM public.practice_workplaces) THEN RAISE EXCEPTION 'Formula import not atomic';END IF;
  END LOOP;
 END LOOP;
 rejected:=false;
 BEGIN PERFORM public.import_practice_workplaces(s,NULL);EXCEPTION WHEN raise_exception THEN rejected:=true;END;
 IF NOT rejected THEN RAISE EXCEPTION 'NULL input';END IF;
 ids:=public.import_practice_workplaces(s,'[{"company_name":"<script>alert(1)</script>","name":"<img src=x onerror=alert(1)>","registration_number":"00123456","field_keys":["hotelnictvi"]}]');
 IF NOT EXISTS(SELECT 1 FROM public.practice_workplaces WHERE id=ids[1] AND name='<img src=x onerror=alert(1)>') THEN RAISE EXCEPTION 'HTML text lost';END IF;
 rejected:=false;
 BEGIN INSERT INTO public.practice_companies(school_id,name,registration_number) VALUES(s,'[TEST] duplicate','00123456');EXCEPTION WHEN unique_violation THEN rejected:=true;END;
 IF NOT rejected THEN RAISE EXCEPTION 'ICO duplicate accepted';END IF;
 EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;