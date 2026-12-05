CREATE OR REPLACE FUNCTION public.practice_assign_student_fields(p_class uuid, p_students uuid[], p_field text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_school uuid; v_uid uuid := auth.uid(); v_n int; v_manager boolean;
BEGIN
  IF v_uid IS NULL OR public.is_demo_user(v_uid) THEN RAISE EXCEPTION 'Nepovoleno'; END IF;
  p_students := ARRAY(SELECT DISTINCT unnest(p_students));
  IF coalesce(cardinality(p_students),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Vyberte 1–500 žáků'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('practice-class-fields:'||p_class::text,0));
  SELECT school_id INTO v_school FROM class_practice_fields WHERE class_id=p_class AND field_key=p_field;
  IF v_school IS NULL THEN RAISE EXCEPTION 'Obor nepatří ke třídě'; END IF;
  v_manager := EXISTS(SELECT 1 FROM user_roles WHERE user_id=v_uid AND role='admin')
    OR public.is_school_leadership(v_school,v_uid);
  IF NOT v_manager THEN
    IF NOT EXISTS(SELECT 1 FROM school_staff_roles r WHERE r.user_id=v_uid AND r.role_kind='practice_lead'
        AND r.school_id=v_school AND r.field_key=p_field
        AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date)) THEN
      RAISE EXCEPTION 'Nemáte oprávnění přiřazovat do tohoto oboru'; END IF;
    IF EXISTS(SELECT 1 FROM unnest(p_students) s WHERE public.practice_student_field(p_class,s) IS NOT NULL AND public.practice_student_field(p_class,s)<>p_field) THEN
      RAISE EXCEPTION 'Žáky jiného oboru může přeřadit jen vedení nebo admin školy'; END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM unnest(p_students) s WHERE NOT EXISTS(
     SELECT 1 FROM class_members m WHERE m.class_id=p_class AND m.user_id=s)) THEN
    RAISE EXCEPTION 'Někteří žáci nejsou ve třídě'; END IF;
  INSERT INTO student_practice_field_history(class_id,student_id,school_id,old_field,new_field,changed_by)
    SELECT p_class,s,v_school,f.field_key,p_field,v_uid FROM unnest(p_students) s
    LEFT JOIN student_practice_fields f ON f.class_id=p_class AND f.student_id=s
    WHERE f.field_key IS DISTINCT FROM p_field;
  INSERT INTO student_practice_fields(class_id,student_id,school_id,field_key,assigned_by)
    SELECT p_class,s,v_school,p_field,v_uid FROM unnest(p_students) s
  ON CONFLICT(class_id,student_id) DO UPDATE SET field_key=EXCLUDED.field_key,assigned_by=v_uid,assigned_at=now()
    WHERE student_practice_fields.field_key<>EXCLUDED.field_key;
  GET DIAGNOSTICS v_n=ROW_COUNT; RETURN v_n;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_assign_student_fields(uuid,uuid[],text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.practice_assign_student_fields(uuid,uuid[],text) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.practice_workplace_student_access(p_school uuid,p_class uuid,p_field text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid())
 AND public.school_module_active(p_school,'practice_diary')
 AND EXISTS(SELECT 1 FROM public.classes WHERE id=p_class AND school_id=p_school)
 AND (public.is_admin() OR public.is_school_leadership(p_school,auth.uid())
 OR p_field=ANY(public.practice_employer_fields(p_school)))
$$;
REVOKE ALL ON FUNCTION public.practice_workplace_student_access(uuid,uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_workplace_student_access(uuid,uuid,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.practice_assign_students_to_workplace(p_workplace uuid,p_students uuid[],p_from date,p_to date,p_move boolean DEFAULT false)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_workplaces%ROWTYPE; sid uuid; cid uuid; fld text; n integer:=0;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) THEN RAISE EXCEPTION 'Přiřazování žáků není dostupné'; END IF;
 IF p_students IS NULL OR cardinality(p_students) NOT BETWEEN 1 AND 500 OR array_position(p_students,NULL) IS NOT NULL OR cardinality(p_students)<>(SELECT count(DISTINCT x) FROM unnest(p_students)x) THEN RAISE EXCEPTION 'Vyberte 1 až 500 různých žáků'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to THEN RAISE EXCEPTION 'Vyberte platné období'; END IF;
 SELECT * INTO w FROM public.practice_workplaces WHERE id=p_workplace FOR UPDATE;
 IF NOT FOUND OR w.archived_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_companies WHERE id=w.company_id AND school_id=w.school_id AND archived_at IS NULL) OR NOT public.school_module_active(w.school_id,'practice_diary') THEN RAISE EXCEPTION 'Pracoviště není dostupné'; END IF;
 IF NOT (public.is_admin() OR public.is_school_leadership(w.school_id,auth.uid()) OR w.field_keys && public.practice_employer_fields(w.school_id)) THEN RAISE EXCEPTION 'Nemáte oprávnění přiřazovat žáky na toto pracoviště'; END IF;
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

