DO $$
DECLARE f text; d text;
BEGIN
 FOREACH f IN ARRAY ARRAY['public.practice_attendance_grid(uuid,date,date)','public.practice_attendance_validate()'] LOOP
  d := pg_get_functiondef(f::regprocedure);
  IF position('coalesce(p.is_preview_student,false)' in d)=0 THEN RAISE EXCEPTION 'Pattern missing in %', f; END IF;
  d := replace(d, 'coalesce(p.is_preview_student,false)', 'public.is_preview_student(p.id)');
  EXECUTE d;
 END LOOP;
END $$;