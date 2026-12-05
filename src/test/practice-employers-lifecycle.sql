-- All fixtures are temporary. Requires privileged test runner; never remove ROLLBACK.
BEGIN;
DO $$
DECLARE s uuid:='17840203-9bd6-47fc-97c3-726c4da82667'; head uuid:='248bbb05-2211-4de2-99a4-e4c86e4e63da';
 b uuid:='27cf3d2c-5fc2-4faf-b930-c7684401c517'; c uuid; wa uuid; wb uuid; wm uuid; expired uuid; inv jsonb; i int; n int; rejected boolean;
BEGIN
 INSERT INTO public.school_leadership_delegates(school_id,user_id,granted_by) VALUES(s,head,head);
 INSERT INTO public.school_staff_roles(school_id,user_id,role_kind,field_key,valid_from,granted_by) VALUES(s,b,'practice_lead','ekonomika',current_date-1,head);
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES(s,'[TEST B]',head) RETURNING id INTO c;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,c,'[TEST A]',ARRAY['hotelnictvi'],head) RETURNING id INTO wa;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,c,'[TEST B]',ARRAY['ekonomika'],head) RETURNING id INTO wb;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES(s,c,'[TEST BOTH]',ARRAY['hotelnictvi','ekonomika'],head) RETURNING id INTO wm;
 INSERT INTO public.practice_workplace_invitations(school_id,workplace_id,token_hash,expires_at,created_by,created_at) VALUES(s,wb,repeat('e',64),now()-interval '1 day',head,now()-interval '8 days') RETURNING id INTO expired;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF (SELECT count(*) FROM public.practice_workplaces)<>2 OR public.practice_employer_site(wa) OR NOT public.practice_employer_site(wb) OR NOT public.practice_employer_site(wm) THEN RAISE EXCEPTION 'B field isolation';END IF;
 UPDATE public.practice_workplaces SET address='[TEST] forbidden' WHERE id=wa;GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'B changes A';END IF;
 FOR i IN 1..10 LOOP inv:=public.prepare_practice_workplace_invitation(wb);END LOOP;
 IF NOT EXISTS(SELECT 1 FROM public.practice_workplace_invitations WHERE id=expired AND revoked_at IS NOT NULL AND expires_at<now()) THEN RAISE EXCEPTION 'Expired not rotated';END IF;
 IF (SELECT count(*) FROM public.practice_workplace_invitations WHERE workplace_id=wb AND revoked_at IS NULL)<>1 THEN RAISE EXCEPTION 'Multiple active invitations';END IF;
 rejected:=false;
 BEGIN PERFORM public.prepare_practice_workplace_invitation(wb);
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'Byl dosažen limit přípravy pozvánek. Zkuste to za hodinu' THEN RAISE;END IF;
  rejected:=true;
 END;
 IF NOT rejected THEN RAISE EXCEPTION 'Rate limit';END IF;
 EXECUTE 'RESET ROLE';
END $$;
ROLLBACK;
