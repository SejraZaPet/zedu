-- Rollback for the approved placement-action migration. Not executed.
DROP FUNCTION IF EXISTS public.practice_move_students(uuid,uuid[],date,date);
DROP FUNCTION IF EXISTS public.practice_end_workplace_student(uuid);

CREATE OR REPLACE FUNCTION public.practice_rotation_validate()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_school uuid; v_fields text[];
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-'ended_at') IS DISTINCT FROM (to_jsonb(OLD)-'ended_at') OR OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL THEN RAISE EXCEPTION 'Historický záznam lze pouze ukončit'; END IF;
  NEW.ended_at:=now(); RETURN NEW;
 END IF;
 IF NEW.ended_at IS NOT NULL THEN RAISE EXCEPTION 'Nový záznam nesmí být ukončen'; END IF;
 SELECT c.school_id INTO v_school FROM public.classes c WHERE c.id=NEW.class_id;
 SELECT array_agg(f.field_key) INTO v_fields FROM public.class_practice_fields f WHERE f.class_id=NEW.class_id;
 IF v_school IS NULL OR v_fields IS NULL OR v_school<>NEW.school_id THEN RAISE EXCEPTION 'Třída nemá obor praxe nebo patří do jiné školy'; END IF;
 IF NEW.student_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=NEW.class_id AND m.user_id=NEW.student_id) THEN RAISE EXCEPTION 'Žák není členem třídy'; END IF;
 IF TG_TABLE_NAME='practice_rotation_presets' THEN
  IF cardinality(NEW.weekdays)<>(SELECT count(DISTINCT d) FROM unnest(NEW.weekdays)d) THEN RAISE EXCEPTION 'Dny nesmějí být duplicitní'; END IF;
  IF NEW.fixed_block AND (NEW.week_parity<>'all' OR NEW.weekdays<>ARRAY[1,2,3,4,5,6,7]) THEN RAISE EXCEPTION 'Pevný blok zahrnuje všechny dny bez parity'; END IF;
  PERFORM 1 FROM public.classes WHERE id=NEW.class_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_rotation_presets p WHERE p.class_id=NEW.class_id AND p.student_id IS NOT DISTINCT FROM NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Předvolby pro stejný cíl se překrývají; nejprve ukončete původní'; END IF;
 ELSIF TG_TABLE_NAME='practice_placements' THEN
  IF NOT EXISTS(SELECT 1 FROM public.practice_workplaces w JOIN public.practice_companies c ON c.id=w.company_id WHERE w.id=NEW.workplace_id AND w.school_id=NEW.school_id AND w.field_keys && v_fields AND w.archived_at IS NULL AND c.archived_at IS NULL) THEN RAISE EXCEPTION 'Pracoviště není aktivní ve škole a oboru třídy'; END IF;
  PERFORM 1 FROM public.profiles WHERE id=NEW.student_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.student_id=NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Žák již má pracoviště v tomto období'; END IF;
 END IF;
 RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.practice_workplace_student_data(p_school uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $function$
DECLARE payload jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR NOT public.school_module_active(p_school,'practice_diary') THEN RAISE EXCEPTION 'Přiřazování žáků není dostupné'; END IF;
 WITH eligible AS (
  SELECT DISTINCT p.id AS student_id,c.id AS class_id,c.name AS class_name,
   btrim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')) AS name,
   public.practice_student_field(c.id,p.id) AS field_key,
   (SELECT max(valid_to) FROM public.class_practice_periods r WHERE r.class_id=c.id AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date)) AS period_to
  FROM public.profiles p JOIN public.class_members m ON m.user_id=p.id JOIN public.classes c ON c.id=m.class_id
  WHERE c.school_id=p_school AND NOT public.is_demo_user(p.id) AND NOT public.is_preview_student(p.id)
   AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role='user')
   AND NOT EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role IN ('teacher','school_admin','admin'))
   AND NOT EXISTS(SELECT 1 FROM public.school_staff_roles r WHERE r.user_id=p.id AND r.school_id=p_school AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date))
   AND public.practice_workplace_student_access(p_school,c.id,public.practice_student_field(c.id,p.id))
 ), visible_workplaces AS (
  SELECT w.id,w.name,w.field_keys FROM public.practice_workplaces w JOIN public.practice_companies c ON c.id=w.company_id AND c.school_id=w.school_id
  WHERE w.school_id=p_school AND w.archived_at IS NULL AND c.archived_at IS NULL
   AND (public.is_admin() OR public.is_school_leadership(p_school,auth.uid()) OR w.field_keys && public.practice_employer_fields(p_school) OR EXISTS(SELECT 1 FROM eligible e WHERE e.field_key=ANY(w.field_keys)))
 ) SELECT jsonb_build_object(
  'students',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.name,e.class_name) FROM eligible e),'[]'::jsonb),
  'placements',coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('class_name',c.name,'first_name',p.first_name,'last_name',p.last_name,'email',p.email) ORDER BY a.valid_from,a.id) FROM public.practice_placements a JOIN visible_workplaces w ON w.id=a.workplace_id LEFT JOIN public.classes c ON c.id=a.class_id LEFT JOIN public.profiles p ON p.id=a.student_id),'[]'::jsonb),
  'workplaces',coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'school_id',p_school,'name',w.name,'field_keys',w.field_keys)) FROM visible_workplaces w),'[]'::jsonb)
 ) INTO payload;
 RETURN payload;
END $function$;
REVOKE ALL ON FUNCTION public.practice_workplace_student_data(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_workplace_student_data(uuid) TO authenticated,service_role;
NOTIFY pgrst, 'reload schema';
