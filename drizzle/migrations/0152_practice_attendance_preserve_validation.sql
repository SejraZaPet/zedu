CREATE OR REPLACE FUNCTION public.practice_attendance_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.id,NEW.school_id,NEW.class_id,NEW.student_id,NEW.day) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.class_id,OLD.student_id,OLD.day) THEN RAISE EXCEPTION 'Identitu záznamu docházky nelze měnit'; END IF;
 IF NOT public.practice_attendance_writable(NEW.class_id) THEN RAISE EXCEPTION 'Opravovat smí pouze vedoucí oboru, vedení nebo admin školy' USING ERRCODE='42501'; END IF;
 IF NEW.status NOT IN ('P','N','O') THEN RAISE EXCEPTION 'Vyberte P, N nebo O' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.classes c JOIN public.class_members m ON m.class_id=c.id JOIN public.profiles p ON p.id=m.user_id WHERE c.id=NEW.class_id AND c.school_id=NEW.school_id AND p.id=NEW.student_id AND NOT public.is_demo_user(p.id) AND NOT coalesce(p.is_preview_student,false) AND NOT EXISTS(SELECT 1 FROM public.preview_students s WHERE s.student_id=p.id) AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role='user') AND NOT EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=p.id AND u.role IN ('admin','school_admin','teacher','lektor'))) THEN RAISE EXCEPTION 'Žák není členem dostupné třídy' USING ERRCODE='23514'; END IF;
 IF NOT public.practice_attendance_planned(NEW.class_id,NEW.student_id,NEW.day) THEN RAISE EXCEPTION 'V tento den žák nemá praxi' USING ERRCODE='23514'; END IF;
 IF NEW.correction_reason IS NULL OR length(btrim(NEW.correction_reason))<3 OR length(btrim(NEW.correction_reason))>500 THEN RAISE EXCEPTION 'a short correction reason is required' USING ERRCODE='23514'; END IF;
 NEW.set_by:=auth.uid();NEW.set_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.practice_attendance_save(p_class uuid,p_student uuid,p_day date,p_status text,p_reason text)
RETURNS TABLE(id uuid,class_id uuid,student_id uuid,day date,status text,correction_reason text)
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE sid uuid;
BEGIN
 IF NOT public.practice_attendance_writable(p_class) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE='42501'; END IF;
 IF p_reason IS NULL OR length(btrim(p_reason))<3 OR length(btrim(p_reason))>500 THEN RAISE EXCEPTION 'a short correction reason is required' USING ERRCODE='23514'; END IF;
 SELECT c.school_id INTO sid FROM public.classes c WHERE c.id=p_class;
 IF sid IS NULL THEN RAISE EXCEPTION 'class not found' USING ERRCODE='23514'; END IF;
 RETURN QUERY INSERT INTO public.practice_attendance AS a(school_id,class_id,student_id,day,status,correction_reason,set_by) VALUES(sid,p_class,p_student,p_day,p_status,btrim(p_reason),auth.uid())
 ON CONFLICT(student_id,day) DO UPDATE SET status=EXCLUDED.status,correction_reason=EXCLUDED.correction_reason,set_by=auth.uid(),set_at=clock_timestamp() WHERE a.class_id=EXCLUDED.class_id
 RETURNING a.id,a.class_id,a.student_id,a.day,a.status,a.correction_reason;
END $$;