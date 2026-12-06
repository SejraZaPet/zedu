DROP FUNCTION public.practice_diary_attendance(uuid,date,date);
CREATE FUNCTION public.practice_diary_attendance(p_class uuid,p_from date,p_to date)
RETURNS TABLE(student_id uuid,work_date date,time_from time without time zone,time_to time without time zone,hours numeric,status text,absent boolean,confirmation_state text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.student_id,e.work_date,e.time_from,e.time_to,e.hours,w.status,e.absent,
 CASE WHEN w.status='confirmed' OR public.practice_week_has_review(w.id) THEN 'confirmed' ELSE 'pending' END AS confirmation_state
 FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id
 WHERE w.class_id=p_class AND w.status IN ('submitted','confirmed') AND p_from<=p_to AND p_to-p_from<=366
 AND e.work_date BETWEEN p_from AND p_to AND NOT public.is_demo_user(auth.uid()) AND public.practice_can_view_attendance(p_class,auth.uid())
 ORDER BY e.work_date,e.time_from;
$$;
REVOKE ALL ON FUNCTION public.practice_diary_attendance(uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) TO authenticated,service_role;