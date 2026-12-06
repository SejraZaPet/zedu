DO $fix$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.practice_workplace_student_data(uuid)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,'public.is_rls_demo_user','')))/length('public.is_rls_demo_user')<>1 THEN
  RAISE EXCEPTION 'Unexpected new candidate function definition; do not modify';
 END IF;
 EXECUTE replace(definition,'public.is_rls_demo_user','public.is_demo_user');
END $fix$;