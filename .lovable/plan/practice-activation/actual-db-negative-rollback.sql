-- Actual DB: demo identity and null identity; no data changes.
BEGIN;
DO $$DECLARE demo uuid; BEGIN
 SELECT id INTO demo FROM public.profiles WHERE public.is_demo_user(id) ORDER BY id LIMIT 1;
 IF demo IS NULL THEN RAISE EXCEPTION 'No actual demo identity available'; END IF;
 PERFORM set_config('request.jwt.claim.sub',demo::text,true);
END $$;
SET LOCAL ROLE authenticated;
DO $$BEGIN
 BEGIN PERFORM public.practice_workplace_student_data('17840203-9bd6-47fc-97c3-726c4da82667'); RAISE EXCEPTION 'Demo roster allowed'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Přiřazování žáků není dostupné' THEN RAISE; END IF; END;
 BEGIN PERFORM public.practice_assign_students_to_workplace('aa124125-0000-4000-8000-000000000003',ARRAY['aa124125-0000-4000-8000-000000000008']::uuid[],current_date,current_date+7,false); RAISE EXCEPTION 'Demo assign allowed'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Přiřazování žáků není dostupné' THEN RAISE; END IF; END;
 IF EXISTS(SELECT 1 FROM public.practice_employer_contacts) OR EXISTS(SELECT 1 FROM public.student_practice_fields) THEN RAISE EXCEPTION 'Demo reads private data'; END IF;
 BEGIN PERFORM public.save_employer_contact('aa124125-0000-4000-8000-000000000002','company','{"contact_email":"qa@example.invalid"}',false,'corporate'); RAISE EXCEPTION 'Demo contact allowed'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Kontakt nelze uložit' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$BEGIN PERFORM set_config('request.jwt.claim.sub','',true); END $$;
SET LOCAL ROLE authenticated;
DO $$BEGIN BEGIN PERFORM public.practice_workplace_student_data('17840203-9bd6-47fc-97c3-726c4da82667'); RAISE EXCEPTION 'Null identity allowed'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Přiřazování žáků není dostupné' THEN RAISE; END IF; END; END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$BEGIN
 BEGIN PERFORM * FROM public.practice_employer_contacts; RAISE EXCEPTION 'Anon contacts'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM * FROM public.student_practice_fields; RAISE EXCEPTION 'Anon fields'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.practice_assign_students_to_workplace('aa124125-0000-4000-8000-000000000003',ARRAY['aa124125-0000-4000-8000-000000000008']::uuid[],current_date,current_date+7,false); RAISE EXCEPTION 'Anon assign'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
ROLLBACK;
