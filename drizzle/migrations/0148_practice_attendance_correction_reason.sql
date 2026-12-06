ALTER TABLE public.practice_attendance ADD COLUMN correction_reason text;
ALTER TABLE public.practice_attendance ADD CONSTRAINT practice_attendance_correction_reason_length CHECK (correction_reason IS NULL OR length(btrim(correction_reason)) BETWEEN 3 AND 500);
CREATE OR REPLACE FUNCTION public.practice_attendance_validate() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT public.is_active_class_student(NEW.class_id,NEW.student_id) THEN RAISE EXCEPTION 'student is not active in this class' USING ERRCODE='23514'; END IF;
 IF public.is_czech_public_holiday(NEW.day) OR NOT public.practice_attendance_planned(NEW.class_id,NEW.student_id,NEW.day) THEN RAISE EXCEPTION 'day is not a planned practice day' USING ERRCODE='23514'; END IF;
 IF NEW.status NOT IN ('P','N','O') THEN RAISE EXCEPTION 'invalid attendance status' USING ERRCODE='23514'; END IF;
 IF NEW.correction_reason IS NULL OR length(btrim(NEW.correction_reason))<3 THEN RAISE EXCEPTION 'a short correction reason is required' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.practice_attendance_writable(p_class uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(SELECT 1 FROM public.classes c WHERE c.id=p_class AND public.school_module_active(c.school_id,'practice_diary') AND public.practice_can_manage_class(c.id,auth.uid()));
$$;
DROP FUNCTION public.practice_attendance_save(uuid,uuid,date,text);
CREATE FUNCTION public.practice_attendance_save(p_class uuid,p_student uuid,p_day date,p_status text,p_reason text)
RETURNS TABLE(id uuid,class_id uuid,student_id uuid,day date,status text,correction_reason text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.practice_attendance_writable(p_class) THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF p_reason IS NULL OR length(btrim(p_reason))<3 OR length(btrim(p_reason))>500 THEN RAISE EXCEPTION 'a short correction reason is required' USING ERRCODE='23514'; END IF;
 RETURN QUERY INSERT INTO public.practice_attendance AS a(class_id,student_id,day,status,correction_reason,set_by) VALUES(p_class,p_student,p_day,p_status,btrim(p_reason),auth.uid())
 ON CONFLICT(class_id,student_id,day) DO UPDATE SET status=EXCLUDED.status,correction_reason=EXCLUDED.correction_reason,set_by=EXCLUDED.set_by,updated_at=now()
 RETURNING a.id,a.class_id,a.student_id,a.day,a.status,a.correction_reason;
END $$;
REVOKE ALL ON FUNCTION public.practice_attendance_save(uuid,uuid,date,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.practice_attendance_save(uuid,uuid,date,text,text) TO authenticated,service_role;
COMMENT ON COLUMN public.practice_attendance.correction_reason IS 'Povinný krátký důvod nové ruční opravy OV/vedení/admina; staré řádky mohou mít NULL.';