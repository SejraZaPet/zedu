CREATE FUNCTION public.practice_assign_students_to_workplace_classes(p_workplace uuid,p_students uuid[],p_classes uuid[],p_from date,p_to date,p_move boolean DEFAULT false)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE w public.practice_workplaces%ROWTYPE; sid uuid; ord integer; cid uuid; fld text; n integer:=0;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) THEN RAISE EXCEPTION 'Přiřazování žáků není dostupné'; END IF;
 IF p_students IS NULL OR cardinality(p_students) NOT BETWEEN 1 AND 500 OR array_position(p_students,NULL) IS NOT NULL OR cardinality(p_students)<>(SELECT count(DISTINCT x) FROM unnest(p_students)x) THEN RAISE EXCEPTION 'Vyberte 1 až 500 různých žáků'; END IF;
 IF p_classes IS NOT NULL AND (cardinality(p_classes)<>cardinality(p_students) OR array_position(p_classes,NULL) IS NOT NULL) THEN RAISE EXCEPTION 'U každého žáka vyberte jednu ověřenou třídu'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to THEN RAISE EXCEPTION 'Vyberte platné období'; END IF;
 SELECT * INTO w FROM public.practice_workplaces WHERE id=p_workplace FOR UPDATE;
 IF NOT FOUND OR w.archived_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_companies WHERE id=w.company_id AND school_id=w.school_id AND archived_at IS NULL) OR NOT public.school_module_active(w.school_id,'practice_diary') THEN RAISE EXCEPTION 'Pracoviště není dostupné'; END IF;
 IF NOT (public.is_admin() OR public.is_school_leadership(w.school_id,auth.uid()) OR w.field_keys && public.practice_employer_fields(w.school_id)) THEN RAISE EXCEPTION 'Nemáte oprávnění přiřazovat žáky na toto pracoviště'; END IF;
 PERFORM id FROM public.profiles WHERE id=ANY(p_students) ORDER BY id FOR UPDATE;
 FOR sid,ord IN SELECT x,ordinality FROM unnest(p_students) WITH ORDINALITY AS u(x,ordinality) ORDER BY x LOOP
  IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=sid AND NOT public.is_demo_user(p.id) AND NOT public.is_preview_student(p.id)
    AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role='user')
    AND NOT EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role IN ('teacher','school_admin','admin'))
    AND NOT EXISTS(SELECT 1 FROM public.school_staff_roles r WHERE r.user_id=p.id AND r.school_id=w.school_id AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date))) THEN RAISE EXCEPTION 'Žák není dostupný v této škole'; END IF;
  IF p_classes IS NULL THEN
   SELECT min(c.id::text)::uuid INTO cid FROM public.class_members m JOIN public.classes c ON c.id=m.class_id WHERE m.user_id=sid AND c.school_id=w.school_id AND public.practice_student_field(c.id,sid)=ANY(w.field_keys) AND public.practice_workplace_student_access(w.school_id,c.id,public.practice_student_field(c.id,sid));
  ELSE
   cid:=p_classes[ord];
  END IF;
  IF cid IS NULL THEN RAISE EXCEPTION 'Žák nemá odpovídající obor, třídu nebo oprávnění'; END IF;
  PERFORM 1 FROM public.classes c WHERE c.id=cid AND c.school_id=w.school_id FOR UPDATE OF c;
  IF NOT FOUND THEN RAISE EXCEPTION 'Vybraná třída nepatří do školy pracoviště'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=cid AND m.user_id=sid) THEN RAISE EXCEPTION 'Žák není členem vybrané třídy'; END IF;
  fld:=public.practice_student_field(cid,sid);
  IF fld IS NULL OR NOT fld=ANY(w.field_keys) OR NOT public.practice_workplace_student_access(w.school_id,cid,fld) THEN RAISE EXCEPTION 'Obor žáka se změnil nebo neodpovídá pracovišti'; END IF;
  IF EXISTS(SELECT 1 FROM public.practice_placements a WHERE a.student_id=sid AND a.ended_at IS NULL AND daterange(a.valid_from,a.valid_to,'[]') && daterange(p_from,p_to,'[]')) THEN
   IF p_move THEN RAISE EXCEPTION 'Přesun se zachováním původního období blokuje stávající pravidlo. Přiřazení nebyla změněna.'; END IF;
   RAISE EXCEPTION 'Žák již má pracoviště v tomto období';
  END IF;
  INSERT INTO public.practice_placements(school_id,class_id,student_id,workplace_id,valid_from,valid_to,created_by) VALUES(w.school_id,cid,sid,w.id,p_from,p_to,auth.uid());
  n:=n+1;
 END LOOP;
 RETURN n;
END $function$;
REVOKE ALL ON FUNCTION public.practice_assign_students_to_workplace_classes(uuid,uuid[],uuid[],date,date,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_assign_students_to_workplace_classes(uuid,uuid[],uuid[],date,date,boolean) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.practice_assign_students_to_workplace(p_workplace uuid,p_students uuid[],p_from date,p_to date,p_move boolean DEFAULT false)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path=public AS $function$
 SELECT public.practice_assign_students_to_workplace_classes(p_workplace,p_students,NULL,p_from,p_to,p_move)
$function$;
REVOKE ALL ON FUNCTION public.practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.practice_workplace_student_data(p_school uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $function$
DECLARE payload jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.is_rls_demo_user(auth.uid()) OR NOT public.school_module_active(p_school,'practice_diary') THEN RAISE EXCEPTION 'Přiřazování žáků není dostupné'; END IF;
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