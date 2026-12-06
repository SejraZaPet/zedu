-- Návrat revize R1 (0148–0152). Neaplikováno; určeno pouze pro schválený rollback.
BEGIN;
DROP FUNCTION public.practice_attendance_grid(uuid,date,date);
CREATE FUNCTION public.practice_attendance_grid(p_class uuid,p_from date,p_to date)
RETURNS TABLE(school_id uuid,class_id uuid,student_id uuid,first_name text,last_name text,day date,planned boolean,status text,can_write boolean,diary_status text,diary_from time,diary_to time,diary_hours numeric,diary_absent boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR NOT public.practice_can_view_attendance(p_class,auth.uid()) THEN RAISE EXCEPTION 'Docházka není dostupná' USING ERRCODE='42501'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from OR p_to-p_from>30 THEN RAISE EXCEPTION 'Vyberte rozsah nejvýše 31 dní' USING ERRCODE='23514'; END IF;
 RETURN QUERY
 SELECT c.school_id,c.id,p.id,p.first_name,p.last_name,d.day,public.practice_attendance_planned(c.id,p.id,d.day),a.status,public.practice_attendance_writable(c.id),diary.diary_status,diary.diary_from,diary.diary_to,diary.diary_hours,diary.diary_absent
 FROM public.classes c JOIN public.class_members cm ON cm.class_id=c.id JOIN public.profiles p ON p.id=cm.user_id
 CROSS JOIN LATERAL(SELECT generate_series(p_from::timestamp,p_to::timestamp,interval '1 day')::date AS day) d
 LEFT JOIN public.practice_attendance a ON a.class_id=c.id AND a.student_id=p.id AND a.day=d.day
 LEFT JOIN LATERAL(
  SELECT CASE WHEN count(e.id)=0 THEN NULL WHEN bool_or(e.absent) THEN 'N' ELSE 'P' END AS diary_status,min(e.time_from) FILTER(WHERE NOT e.absent) AS diary_from,max(e.time_to) FILTER(WHERE NOT e.absent) AS diary_to,sum(e.hours) AS diary_hours,CASE WHEN count(e.id)=0 THEN NULL ELSE bool_or(e.absent) END AS diary_absent
  FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id AND w.student_id=e.student_id
  WHERE w.class_id=c.id AND w.student_id=p.id AND w.status IN ('submitted','confirmed') AND e.work_date=d.day
 ) diary ON a.id IS NULL
 WHERE c.id=p_class AND public.practice_attendance_readable(c.id,p.id) AND NOT public.is_demo_user(p.id) AND NOT coalesce(p.is_preview_student,false)
 AND NOT EXISTS(SELECT 1 FROM public.preview_students ps WHERE ps.student_id=p.id) AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role='user')
 AND NOT EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role IN ('admin','school_admin','teacher','lektor')) ORDER BY p.last_name,p.first_name,p.id,d.day;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_attendance_grid(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_attendance_grid(uuid,date,date) TO authenticated,service_role;

DROP FUNCTION public.practice_diary_attendance(uuid,date,date);
CREATE FUNCTION public.practice_diary_attendance(p_class uuid,p_from date,p_to date)
RETURNS TABLE(student_id uuid,work_date date,time_from time,time_to time,hours numeric,status text,absent boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.student_id,e.work_date,e.time_from,e.time_to,e.hours,w.status,e.absent FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id JOIN public.classes c ON c.id=w.class_id
 WHERE w.class_id=p_class AND p_from<=p_to AND p_to-p_from<=366 AND e.work_date BETWEEN p_from AND p_to AND NOT public.is_demo_user(auth.uid()) AND public.practice_can_view_attendance(p_class,auth.uid()) ORDER BY e.work_date,e.time_from
$$;
REVOKE ALL ON FUNCTION public.practice_diary_attendance(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) TO authenticated,service_role;

DROP FUNCTION public.practice_attendance_save(uuid,uuid,date,text,text);
CREATE FUNCTION public.practice_attendance_save(p_class uuid,p_student uuid,p_day date,p_status text) RETURNS public.practice_attendance LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE row public.practice_attendance;sid uuid;
BEGIN
 IF NOT public.practice_attendance_writable(p_class) THEN RAISE EXCEPTION 'Docházku smí zapisovat pouze třídní dané třídy nebo vedení školy' USING ERRCODE='42501'; END IF;
 SELECT school_id INTO sid FROM public.classes WHERE id=p_class;
 INSERT INTO public.practice_attendance(school_id,class_id,student_id,day,status,set_by) VALUES(sid,p_class,p_student,p_day,p_status,auth.uid()) ON CONFLICT(student_id,day) DO UPDATE SET status=excluded.status,set_by=auth.uid() WHERE practice_attendance.class_id=excluded.class_id RETURNING * INTO row;
 IF row.id IS NULL THEN RAISE EXCEPTION 'Žák má tento den docházku v jiné třídě'; END IF;RETURN row;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_attendance_save(uuid,uuid,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_attendance_save(uuid,uuid,date,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.practice_attendance_writable(p_class uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(SELECT 1 FROM public.classes c WHERE c.id=p_class AND public.school_module_active(c.school_id,'practice_diary') AND (EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=auth.uid() AND u.role='admin') OR public.is_school_leadership(c.school_id,auth.uid()) OR public.is_class_homeroom_teacher(c.id,auth.uid())))
$$;
CREATE OR REPLACE FUNCTION public.practice_attendance_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.id,NEW.school_id,NEW.class_id,NEW.student_id,NEW.day) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.class_id,OLD.student_id,OLD.day) THEN RAISE EXCEPTION 'Identitu záznamu docházky nelze měnit'; END IF;
 IF NOT public.practice_attendance_writable(NEW.class_id) THEN RAISE EXCEPTION 'Docházku smí zapisovat pouze třídní dané třídy nebo vedení školy' USING ERRCODE='42501'; END IF;
 IF NEW.status NOT IN ('P','N','O') THEN RAISE EXCEPTION 'Vyberte P, N nebo O' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.classes c JOIN public.class_members m ON m.class_id=c.id JOIN public.profiles p ON p.id=m.user_id WHERE c.id=NEW.class_id AND c.school_id=NEW.school_id AND p.id=NEW.student_id AND NOT public.is_demo_user(p.id) AND NOT coalesce(p.is_preview_student,false) AND NOT EXISTS(SELECT 1 FROM public.preview_students s WHERE s.student_id=p.id) AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role='user') AND NOT EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role IN ('admin','school_admin','teacher','lektor'))) THEN RAISE EXCEPTION 'Žák není členem dostupné třídy' USING ERRCODE='23514'; END IF;
 IF NOT public.practice_attendance_planned(NEW.class_id,NEW.student_id,NEW.day) THEN RAISE EXCEPTION 'V tento den žák nemá praxi' USING ERRCODE='23514'; END IF;
 NEW.set_by:=auth.uid();NEW.set_at:=clock_timestamp();RETURN NEW;
END $$;
ALTER TABLE public.practice_attendance DROP CONSTRAINT practice_attendance_correction_reason_length;
ALTER TABLE public.practice_attendance DROP COLUMN correction_reason;
NOTIFY pgrst,'reload schema';
COMMIT;
