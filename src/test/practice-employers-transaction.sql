-- F2 smoke tests. Run in a privileged connection, always with ROLLBACK.
-- Existing schools/users are read-only fixtures; no F1 settings or role rows are changed.
BEGIN;
DO $$
DECLARE c uuid; w uuid; h uuid; a uuid; failed boolean;
BEGIN
 INSERT INTO public.practice_companies(school_id,name,created_by) VALUES('17840203-9bd6-47fc-97c3-726c4da82667','[TEST F2 ROLLBACK]', '11d2b1b8-b1f3-4642-8914-d86de618d80b') RETURNING id INTO c;
 INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES('17840203-9bd6-47fc-97c3-726c4da82667',c,'[TEST F2 ROLLBACK]',ARRAY['hotelnictvi'],'11d2b1b8-b1f3-4642-8914-d86de618d80b') RETURNING id INTO w;
 failed:=false;
 BEGIN INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES('e83c8907-8f6e-40ff-9203-1146320ac936',c,'[TEST BAD SCHOOL]',ARRAY['hotelnictvi'],'11d2b1b8-b1f3-4642-8914-d86de618d80b'); EXCEPTION WHEN foreign_key_violation THEN failed:=true; END;
 IF NOT failed THEN RAISE EXCEPTION 'TEST: vazba na jinou školu prošla'; END IF;
 failed:=false;
 BEGIN INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES('17840203-9bd6-47fc-97c3-726c4da82667',c,'[TEST BAD FIELD]',ARRAY['sladek'],'11d2b1b8-b1f3-4642-8914-d86de618d80b'); EXCEPTION WHEN check_violation THEN failed:=true; END;
 IF NOT failed THEN RAISE EXCEPTION 'TEST: nepovolený obor prošel'; END IF;
 failed:=false;
 BEGIN INSERT INTO public.practice_workplaces(school_id,company_id,name,field_keys,created_by) VALUES('17840203-9bd6-47fc-97c3-726c4da82667',c,'[TEST DUPLICATE FIELD]',ARRAY['hotelnictvi','hotelnictvi'],'11d2b1b8-b1f3-4642-8914-d86de618d80b'); EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Obory nesmějí být duplicitní' THEN RAISE; END IF; failed:=true; END;
 IF NOT failed THEN RAISE EXCEPTION 'TEST: duplicitní obor prošel'; END IF;
 INSERT INTO public.practice_workplace_contacts(school_id,workplace_id,name,contact,valid_from,created_by) VALUES('17840203-9bd6-47fc-97c3-726c4da82667',w,'[TEST CONTACT]','',current_date,'11d2b1b8-b1f3-4642-8914-d86de618d80b') RETURNING id INTO h;
 UPDATE public.practice_workplace_contacts SET valid_to=current_date WHERE id=h;
 failed:=false;
 BEGIN UPDATE public.practice_workplace_contacts SET name='[TEST CHANGE]' WHERE id=h; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Historický záznam lze pouze ukončit' THEN RAISE; END IF; failed:=true; END;
 IF NOT failed THEN RAISE EXCEPTION 'TEST: změna kontaktu prošla'; END IF;
 failed:=false;
 BEGIN UPDATE public.practice_workplace_contacts SET valid_to=NULL WHERE id=h; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Ukončenou platnost nelze prodloužit' THEN RAISE; END IF; failed:=true; END;
 IF NOT failed THEN RAISE EXCEPTION 'TEST: prodloužení historie prošlo'; END IF;
 INSERT INTO public.practice_workplace_agreements(school_id,workplace_id,status,valid_from,created_by) VALUES('17840203-9bd6-47fc-97c3-726c4da82667',w,'signed',current_date,'11d2b1b8-b1f3-4642-8914-d86de618d80b') RETURNING id INTO a;
 UPDATE public.practice_workplace_agreements SET valid_to=current_date WHERE id=a;
 failed:=false;
 BEGIN UPDATE public.practice_workplace_agreements SET status='missing' WHERE id=a; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Historický záznam lze pouze ukončit' THEN RAISE; END IF; failed:=true; END;
 IF NOT failed THEN RAISE EXCEPTION 'TEST: přepis dohody prošel'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11d2b1b8-b1f3-4642-8914-d86de618d80b',true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.practice_companies) OR EXISTS(SELECT 1 FROM public.practice_workplaces) OR EXISTS(SELECT 1 FROM public.practice_workplace_contacts) OR EXISTS(SELECT 1 FROM public.practice_workplace_agreements) OR EXISTS(SELECT 1 FROM public.practice_workplace_invitations) THEN RAISE EXCEPTION 'TEST: bez modulu lze číst'; END IF;
 IF EXISTS(SELECT 1 FROM public.my_practice_employer_schools()) THEN RAISE EXCEPTION 'TEST: bez modulu lze spravovat'; END IF;
END $$;
ROLLBACK;
