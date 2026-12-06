DO $fix$
DECLARE signatures text[]:=ARRAY['public.practice_workplace_student_data(uuid)','public.practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean)','public.practice_assign_student_fields(uuid,uuid[],text)','public.practice_class_student_roster(uuid)']; signature text; definition text; qualified constant text:='AND NOT EXISTS(SELECT 1 FROM public.preview_students v WHERE v.student_id=p.id)'; unqualified constant text:='AND NOT EXISTS(SELECT 1 FROM preview_students v WHERE v.student_id=p.id)'; occurrences integer;
BEGIN
 FOREACH signature IN ARRAY signatures LOOP
  SELECT pg_get_functiondef(signature::regprocedure) INTO definition;
  occurrences:=(length(definition)-length(replace(definition,qualified,'')))/length(qualified)+(length(definition)-length(replace(definition,unqualified,'')))/length(unqualified);
  IF occurrences<>1 THEN RAISE EXCEPTION 'Unexpected preview predicate count for %: %',signature,occurrences; END IF;
  definition:=replace(definition,qualified,'AND TRUE');
  definition:=replace(definition,unqualified,'AND TRUE');
  EXECUTE definition;
 END LOOP;
END $fix$;