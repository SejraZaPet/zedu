-- NEW functions only. Local rollback test; not an applied migration.
CREATE FUNCTION public.practice_workplace_student_access(p_school uuid,p_class uuid,p_field text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid())
 AND public.school_module_active(p_school,'practice_diary')
 AND EXISTS(SELECT 1 FROM public.classes WHERE id=p_class AND school_id=p_school)
 AND (public.is_admin() OR public.is_school_leadership(p_school,auth.uid())
 OR p_field=ANY(public.practice_employer_fields(p_school))
 OR public.is_class_homeroom_teacher(p_class,auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.practice_workplace_student_access(uuid,uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_workplace_student_access(uuid,uuid,text) TO authenticated,service_role;

CREATE FUNCTION public.practice_workplace_student_data(p_school uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE payload jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR NOT public.school_module_active(p_school,'practice_diary') THEN RAISE EXCEPTION 'Přiřazování žáků není dostupné'; END IF;
 WITH eligible AS (
 SELECT DISTINCT p.id AS student_id,c.id AS class_id,c.name AS class_name,
 btrim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')) AS name,
 public.practice_student_field(c.id,p.id) AS field_key,
 (SELECT max(valid_to) FROM public.class_practice_periods r WHERE r.class_id=c.id AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date)) AS period_to
 FROM public.profiles p JOIN public.class_members m ON m.user_id=p.id JOIN public.classes c ON c.id=m.class_id
 WHERE p.school_id=p_school AND c.school_id=p_school AND NOT public.is_demo_user(p.id)
 AND NOT EXISTS(SELECT 1 FROM public.preview_students v WHERE v.student_id=p.id)
 AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role='user')
 AND public.practice_workplace_student_access(p_school,c.id,public.practice_student_field(c.id,p.id))
 ) SELECT jsonb_build_object(
 'students',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.name,e.class_name) FROM eligible e),'[]'::jsonb),
 'placements',coalesce((SELECT jsonb_agg(to_jsonb(a)) FROM public.practice_placements a WHERE a.school_id=p_school AND EXISTS(SELECT 1 FROM eligible e WHERE e.student_id=a.student_id AND e.class_id=a.class_id)),'[]'::jsonb),
 'workplaces',coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'school_id',w.school_id,'name',w.name,'field_keys',w.field_keys)) FROM public.practice_workplaces w JOIN public.practice_companies c ON c.id=w.company_id AND c.school_id=w.school_id WHERE w.school_id=p_school AND w.archived_at IS NULL AND c.archived_at IS NULL AND (public.is_admin() OR public.is_school_leadership(p_school,auth.uid()) OR w.field_keys && public.practice_employer_fields(p_school) OR EXISTS(SELECT 1 FROM eligible e WHERE e.field_key=ANY(w.field_keys)))),'[]'::jsonb)
 ) INTO payload;
 RETURN payload;
END $$;
REVOKE ALL ON FUNCTION public.practice_workplace_student_data(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_workplace_student_data(uuid) TO authenticated,service_role;

CREATE FUNCTION public.practice_assign_students_to_workplace(p_workplace uuid,p_students uuid[],p_from date,p_to date,p_move boolean DEFAULT false)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_workplaces%ROWTYPE; sid uuid; cid uuid; fld text; n integer:=0;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) THEN RAISE EXCEPTION 'Přiřazování žáků není dostupné'; END IF;
 IF p_students IS NULL OR cardinality(p_students) NOT BETWEEN 1 AND 500 OR array_position(p_students,NULL) IS NOT NULL OR cardinality(p_students)<>(SELECT count(DISTINCT x) FROM unnest(p_students)x) THEN RAISE EXCEPTION 'Vyberte 1 až 500 různých žáků'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to THEN RAISE EXCEPTION 'Vyberte platné období'; END IF;
 SELECT * INTO w FROM public.practice_workplaces WHERE id=p_workplace FOR UPDATE;
 IF NOT FOUND OR w.archived_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_companies WHERE id=w.company_id AND school_id=w.school_id AND archived_at IS NULL) OR NOT public.school_module_active(w.school_id,'practice_diary') THEN RAISE EXCEPTION 'Pracoviště není dostupné'; END IF;
 -- Sorted profile locks serialize overlapping batches and the existing insert trigger.
 PERFORM id FROM public.profiles WHERE id=ANY(p_students) ORDER BY id FOR UPDATE;
 FOR sid IN SELECT x FROM unnest(p_students)x ORDER BY x LOOP
  IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=sid AND p.school_id=w.school_id AND NOT public.is_demo_user(p.id) AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role='user') AND NOT EXISTS(SELECT 1 FROM public.preview_students v WHERE v.student_id=p.id)) THEN RAISE EXCEPTION 'Žák není dostupný v této škole'; END IF;
  SELECT min(c.id::text)::uuid INTO cid FROM public.class_members m JOIN public.classes c ON c.id=m.class_id WHERE m.user_id=sid AND c.school_id=w.school_id AND public.practice_student_field(c.id,sid)=ANY(w.field_keys) AND public.practice_workplace_student_access(w.school_id,c.id,public.practice_student_field(c.id,sid)) HAVING count(DISTINCT c.id)=1;
  IF cid IS NULL THEN RAISE EXCEPTION 'Žák nemá odpovídající obor, třídu nebo oprávnění'; END IF;
  -- Lock the class against concurrent field reassignment; field RPC shares this lock.
  PERFORM 1 FROM public.classes WHERE id=cid FOR UPDATE;
  fld:=public.practice_student_field(cid,sid);
  IF fld IS NULL OR NOT fld=ANY(w.field_keys) OR NOT public.practice_workplace_student_access(w.school_id,cid,fld) THEN RAISE EXCEPTION 'Obor žáka se změnil'; END IF;
  IF EXISTS(SELECT 1 FROM public.practice_placements a WHERE a.student_id=sid AND a.ended_at IS NULL AND daterange(a.valid_from,a.valid_to,'[]') && daterange(p_from,p_to,'[]')) THEN
   IF p_move THEN RAISE EXCEPTION 'Přesun se zachováním původního období blokuje stávající pravidlo. Přiřazení nebyla změněna.'; END IF;
   RAISE EXCEPTION 'Žák již má pracoviště v tomto období';
  END IF;
  INSERT INTO public.practice_placements(school_id,class_id,student_id,workplace_id,valid_from,valid_to,created_by) VALUES(w.school_id,cid,sid,w.id,p_from,p_to,auth.uid());
  n:=n+1;
 END LOOP;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_assign_students_to_workplace(uuid,uuid[],date,date,boolean) TO authenticated,service_role;

CREATE FUNCTION public.practice_end_workplace_student(p_placement uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.practice_placements%ROWTYPE; fld text;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) THEN RAISE EXCEPTION 'Ukončení není dostupné'; END IF;
 SELECT * INTO a FROM public.practice_placements WHERE id=p_placement FOR UPDATE;
 IF NOT FOUND OR a.ended_at IS NOT NULL THEN RAISE EXCEPTION 'Přiřazení již není aktivní'; END IF;
 fld:=public.practice_student_field(a.class_id,a.student_id);
 IF NOT public.practice_workplace_student_access(a.school_id,a.class_id,fld) THEN RAISE EXCEPTION 'Nemáte oprávnění k této třídě a oboru'; END IF;
 UPDATE public.practice_placements SET ended_at=now() WHERE id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.practice_end_workplace_student(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_end_workplace_student(uuid) TO authenticated,service_role;
