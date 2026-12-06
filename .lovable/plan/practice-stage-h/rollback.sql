-- Návrat před 0140. Nikdy nemaže ani neupravuje hodnocení.
BEGIN;
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.practice_week_reviews WHERE not_graded OR grade IS NULL OR length(btrim(evaluation))=0)
 OR EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE not_graded OR grade IS NULL OR length(btrim(evaluation))=0)
 THEN RAISE EXCEPTION 'Rollback by ztratil hodnocení N nebo prázdný text; nejprve je nutné samostatné rozhodnutí o těchto záznamech'; END IF;
END $$;
DO $portal$
DECLARE definition text;
DECLARE new_json text := $fragment$jsonb_build_object('grade',cf.grade,'not_graded',cf.not_graded,'evaluation',cf.evaluation,'responsible_name',cf.responsible_name,'confirmed_hours',cf.confirmed_hours,'created_at',cf.created_at)$fragment$;
DECLARE old_json text := $fragment$jsonb_build_object('grade',cf.grade,'evaluation',cf.evaluation,'responsible_name',cf.responsible_name,'confirmed_hours',cf.confirmed_hours,'created_at',cf.created_at)$fragment$;
DECLARE new_insert text := $fragment$INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,not_graded,evaluation,responsible_name,confirmed_hours)$fragment$;
DECLARE old_insert text := $fragment$INSERT INTO public.practice_portal_confirmations(week_id,access_id,session_id,grade,evaluation,responsible_name,confirmed_hours)$fragment$;
DECLARE new_values text := $fragment$VALUES(w.id,a.id,s.id,(p_data->>'grade')::smallint,COALESCE((p_data->>'not_graded')::boolean,false),p_data->>'evaluation',p_data->>'responsible_name',total)$fragment$;
DECLARE old_values text := $fragment$VALUES(w.id,a.id,s.id,(p_data->>'grade')::smallint,p_data->>'evaluation',p_data->>'responsible_name',total)$fragment$;
BEGIN
 SELECT pg_get_functiondef('public.practice_portal_command(text,jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,new_json,'')))<>length(new_json) THEN RAISE EXCEPTION 'Neočekávaná definice portálového potvrzení'; END IF;
 IF (length(definition)-length(replace(definition,new_insert,'')))<>length(new_insert) THEN RAISE EXCEPTION 'Neočekávaná definice vložení potvrzení'; END IF;
 IF (length(definition)-length(replace(definition,new_values,'')))<>length(new_values) THEN RAISE EXCEPTION 'Neočekávané hodnoty potvrzení'; END IF;
 definition:=replace(replace(replace(definition,new_json,old_json),new_insert,old_insert),new_values,old_values);
 EXECUTE definition;
END $portal$;
ALTER TABLE public.practice_week_reviews DROP CONSTRAINT practice_week_reviews_grade_state_check;
ALTER TABLE public.practice_portal_confirmations DROP CONSTRAINT practice_portal_confirmations_grade_state_check;
ALTER TABLE public.practice_week_reviews DROP COLUMN not_graded;
ALTER TABLE public.practice_portal_confirmations DROP COLUMN not_graded;
ALTER TABLE public.practice_week_reviews DROP CONSTRAINT practice_week_reviews_evaluation_check;
ALTER TABLE public.practice_portal_confirmations DROP CONSTRAINT practice_portal_confirmations_evaluation_check;
ALTER TABLE public.practice_week_reviews ALTER COLUMN evaluation DROP DEFAULT;
ALTER TABLE public.practice_portal_confirmations ALTER COLUMN evaluation DROP DEFAULT;
ALTER TABLE public.practice_week_reviews ADD CONSTRAINT practice_week_reviews_evaluation_check CHECK(length(btrim(evaluation)) BETWEEN 1 AND 10000);
ALTER TABLE public.practice_portal_confirmations ADD CONSTRAINT practice_portal_confirmations_evaluation_check CHECK(length(btrim(evaluation)) BETWEEN 1 AND 10000);
ALTER TABLE public.practice_week_reviews ALTER COLUMN grade SET NOT NULL;
ALTER TABLE public.practice_portal_confirmations ALTER COLUMN grade SET NOT NULL;
ROLLBACK;
-- Pro skutečný návrat po kontrole nahraďte poslední ROLLBACK příkazem COMMIT.
