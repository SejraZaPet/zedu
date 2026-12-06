ALTER TABLE public.practice_week_reviews ADD COLUMN not_graded boolean NOT NULL DEFAULT false;
ALTER TABLE public.practice_portal_confirmations ADD COLUMN not_graded boolean NOT NULL DEFAULT false;
ALTER TABLE public.practice_week_reviews ALTER COLUMN grade DROP NOT NULL;
ALTER TABLE public.practice_portal_confirmations ALTER COLUMN grade DROP NOT NULL;
ALTER TABLE public.practice_week_reviews DROP CONSTRAINT practice_week_reviews_evaluation_check;
ALTER TABLE public.practice_portal_confirmations DROP CONSTRAINT practice_portal_confirmations_evaluation_check;
ALTER TABLE public.practice_week_reviews ALTER COLUMN evaluation SET DEFAULT '';
ALTER TABLE public.practice_portal_confirmations ALTER COLUMN evaluation SET DEFAULT '';
ALTER TABLE public.practice_week_reviews ADD CONSTRAINT practice_week_reviews_evaluation_check CHECK(length(btrim(evaluation))<=10000);
ALTER TABLE public.practice_portal_confirmations ADD CONSTRAINT practice_portal_confirmations_evaluation_check CHECK(length(btrim(evaluation))<=10000);
ALTER TABLE public.practice_week_reviews ADD CONSTRAINT practice_week_reviews_grade_state_check CHECK((not_graded AND grade IS NULL) OR (NOT not_graded AND grade BETWEEN 1 AND 5));
ALTER TABLE public.practice_portal_confirmations ADD CONSTRAINT practice_portal_confirmations_grade_state_check CHECK((not_graded AND grade IS NULL) OR (NOT not_graded AND grade BETWEEN 1 AND 5));
DO $portal$
DECLARE definition text;
DECLARE old_json text := $fragment$jsonb_build_object('grade',cf.grade,'evaluation',cf.evaluation,'responsible_name',cf.responsible_name,'confirmed_hours',cf.confirmed_hours,'created_at',cf.created_at)$fragment$;
DECLARE new_json text := $fragment$jsonb_build_object('grade',cf.grade,'not_graded',cf.not_graded,'evaluation',cf.evaluation,'responsible_name',cf.responsible_name,'confirmed_hours',cf.confirmed_hours,'created_at',cf.created_at)$fragment$;
DECLARE old_insert text := $fragment$INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,evaluation,responsible_name,confirmed_hours)$fragment$;
DECLARE new_insert text := $fragment$INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,not_graded,evaluation,responsible_name,confirmed_hours)$fragment$;
DECLARE old_values text := $fragment$VALUES(w.id,a.id,s.id,(p_data->>'grade')::smallint,p_data->>'evaluation',p_data->>'responsible_name',total)$fragment$;
DECLARE new_values text := $fragment$VALUES(w.id,a.id,s.id,(p_data->>'grade')::smallint,COALESCE((p_data->>'not_graded')::boolean,false),p_data->>'evaluation',p_data->>'responsible_name',total)$fragment$;
BEGIN
 SELECT pg_get_functiondef('public.practice_portal_command(text,jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,old_json,'')))<>length(old_json) THEN RAISE EXCEPTION 'Neočekávaná definice portálového potvrzení'; END IF;
 IF (length(definition)-length(replace(definition,old_insert,'')))<>length(old_insert) THEN RAISE EXCEPTION 'Neočekávaná definice vložení potvrzení'; END IF;
 IF (replace(definition,old_values,'')=definition) THEN RAISE EXCEPTION 'Neočekávané hodnoty potvrzení'; END IF;
 definition:=replace(replace(replace(definition,old_json,new_json),old_insert,new_insert),old_values,new_values);
 EXECUTE definition;
END $portal$;