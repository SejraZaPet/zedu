DO $fix$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.practice_workplace_student_data(uuid)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,'public.is_rls_demo_user(auth.uid())','')))/length('public.is_rls_demo_user(auth.uid())')<>1 THEN RAISE EXCEPTION 'Unexpected demo guard count'; END IF;
 definition:=replace(definition,'public.is_rls_demo_user(auth.uid())','public.is_demo_user(auth.uid())');
 EXECUTE definition;
END $fix$;