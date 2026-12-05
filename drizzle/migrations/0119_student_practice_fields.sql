CREATE TABLE public.student_practice_fields(
  class_id uuid NOT NULL, student_id uuid NOT NULL, school_id uuid NOT NULL,
  field_key text NOT NULL, assigned_by uuid NOT NULL, assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(class_id, student_id),
  FOREIGN KEY(class_id, field_key) REFERENCES public.class_practice_fields(class_id, field_key) ON DELETE RESTRICT);
CREATE INDEX student_practice_fields_class_field_idx ON public.student_practice_fields(class_id, field_key);
CREATE INDEX student_practice_fields_student_idx ON public.student_practice_fields(student_id);
CREATE TABLE public.student_practice_field_history(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), class_id uuid NOT NULL, student_id uuid NOT NULL,
  school_id uuid NOT NULL, old_field text, new_field text NOT NULL, changed_by uuid NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX student_practice_field_history_idx ON public.student_practice_field_history(class_id, student_id, changed_at DESC);
GRANT SELECT ON public.student_practice_fields, public.student_practice_field_history TO authenticated;
GRANT ALL ON public.student_practice_fields, public.student_practice_field_history TO service_role;
ALTER TABLE public.student_practice_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_practice_field_history ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.practice_student_field(p_class uuid, p_student uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE(
    (SELECT field_key FROM public.student_practice_fields WHERE class_id=p_class AND student_id=p_student),
    (SELECT min(field_key) FROM public.class_practice_fields WHERE class_id=p_class HAVING count(*)=1)) $$;

CREATE FUNCTION public.practice_is_lead_for_student(p_class uuid, p_student uuid, p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM public.classes c JOIN public.school_staff_roles r ON r.school_id=c.school_id
    WHERE c.id=p_class AND r.user_id=p_user AND r.role_kind='practice_lead'
      AND r.field_key=public.practice_student_field(p_class,p_student)
      AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date)) $$;

CREATE FUNCTION public.practice_field_row_visible(p_class uuid, p_school uuid, p_student uuid, p_field text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND (
    p_student=auth.uid()
    OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='admin')
    OR public.is_school_leadership(p_school,auth.uid())
    OR public.is_class_homeroom_teacher(p_class,auth.uid())
    OR EXISTS(SELECT 1 FROM public.school_staff_roles r WHERE r.user_id=auth.uid() AND r.role_kind='practice_lead'
      AND r.school_id=p_school AND r.field_key=p_field
      AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date))) $$;

CREATE POLICY spf_read ON public.student_practice_fields FOR SELECT TO authenticated
  USING (public.practice_field_row_visible(class_id,school_id,student_id,field_key));
CREATE POLICY demo_guard_spf ON public.student_practice_fields AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid())));
CREATE POLICY spfh_read ON public.student_practice_field_history FOR SELECT TO authenticated
  USING (student_id<>(select auth.uid()) AND public.practice_field_row_visible(class_id,school_id,student_id,new_field));
CREATE POLICY demo_guard_spfh ON public.student_practice_field_history AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid())));

CREATE FUNCTION public.practice_assign_student_fields(p_class uuid, p_students uuid[], p_field text)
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
    OR public.is_school_leadership(v_school,v_uid) OR public.is_class_homeroom_teacher(p_class,v_uid);
  IF NOT v_manager THEN
    IF NOT EXISTS(SELECT 1 FROM school_staff_roles r WHERE r.user_id=v_uid AND r.role_kind='practice_lead'
        AND r.school_id=v_school AND r.field_key=p_field
        AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date)) THEN
      RAISE EXCEPTION 'Nemáte oprávnění přiřazovat do tohoto oboru'; END IF;
    IF EXISTS(SELECT 1 FROM student_practice_fields f WHERE f.class_id=p_class AND f.student_id=ANY(p_students) AND f.field_key<>p_field) THEN
      RAISE EXCEPTION 'Žáky jiného oboru může přeřadit jen vedení nebo třídní'; END IF;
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
REVOKE EXECUTE ON FUNCTION public.practice_student_field(uuid,uuid), public.practice_is_lead_for_student(uuid,uuid,uuid), public.practice_field_row_visible(uuid,uuid,uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.practice_student_field(uuid,uuid), public.practice_is_lead_for_student(uuid,uuid,uuid), public.practice_field_row_visible(uuid,uuid,uuid,text) TO authenticated, service_role;