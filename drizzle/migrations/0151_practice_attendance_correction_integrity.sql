CREATE OR REPLACE FUNCTION public.practice_attendance_save(p_class uuid,p_student uuid,p_day date,p_status text,p_reason text)
RETURNS TABLE(id uuid,class_id uuid,student_id uuid,day date,status text,correction_reason text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid;
BEGIN
 IF NOT public.practice_attendance_writable(p_class) THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF p_reason IS NULL OR length(btrim(p_reason))<3 OR length(btrim(p_reason))>500 THEN RAISE EXCEPTION 'a short correction reason is required' USING ERRCODE='23514'; END IF;
 SELECT c.school_id INTO sid FROM public.classes c WHERE c.id=p_class;
 IF sid IS NULL THEN RAISE EXCEPTION 'class not found' USING ERRCODE='23514'; END IF;
 RETURN QUERY INSERT INTO public.practice_attendance AS a(school_id,class_id,student_id,day,status,correction_reason,set_by) VALUES(sid,p_class,p_student,p_day,p_status,btrim(p_reason),auth.uid())
 ON CONFLICT(student_id,day) DO UPDATE SET status=EXCLUDED.status,correction_reason=EXCLUDED.correction_reason,set_by=EXCLUDED.set_by,updated_at=now() WHERE a.class_id=EXCLUDED.class_id
 RETURNING a.id,a.class_id,a.student_id,a.day,a.status,a.correction_reason;
END $$;