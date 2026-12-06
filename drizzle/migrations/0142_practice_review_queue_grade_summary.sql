DROP FUNCTION public.my_practice_review_queue(date,date);
CREATE FUNCTION public.my_practice_review_queue(p_from date,p_to date)
RETURNS TABLE(week_id uuid,class_id uuid,school_id uuid,student_id uuid,week_start date,submitted_at timestamptz,reviewed boolean,overdue boolean,grade smallint,not_graded boolean,hours numeric,day_count integer,checked boolean,returned boolean,week_status text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to OR p_to-p_from>366 THEN RAISE EXCEPTION 'Vyberte rozsah nejvýše 366 dnů';END IF;
 RETURN QUERY
 SELECT w.id,w.class_id,w.school_id,w.student_id,w.week_start,w.submitted_at,
  rating.rated_at IS NOT NULL AS reviewed,
  w.submitted_at<now()-interval '7 days' AND rating.rated_at IS NULL AS overdue,
  rating.grade,rating.not_graded,
  COALESCE(summary.hours,0)::numeric AS hours,COALESCE(summary.day_count,0)::integer AS day_count,
  false AS checked,false AS returned,w.status AS week_status
 FROM public.practice_diary_weeks w
 LEFT JOIN LATERAL(
  SELECT COALESCE(sum(e.hours),0) AS hours,count(DISTINCT e.work_date) FILTER(WHERE NOT e.absent) AS day_count
  FROM public.practice_diary_entries e WHERE e.week_id=w.id AND e.student_id=w.student_id
 ) summary ON true
 LEFT JOIN LATERAL(
  SELECT rating.grade,rating.not_graded,rating.created_at AS rated_at FROM (
   SELECT r.grade,r.not_graded,r.created_at FROM public.practice_week_reviews r
   WHERE r.week_id=w.id AND NOT EXISTS(SELECT 1 FROM public.practice_week_reviews next WHERE next.previous_id=r.id)
   UNION ALL
   SELECT cf.grade,cf.not_graded,cf.created_at FROM public.practice_portal_confirmations cf WHERE cf.week_id=w.id
  ) rating ORDER BY rating.created_at DESC LIMIT 1
 ) rating ON true
 WHERE w.week_start BETWEEN p_from AND p_to AND w.status IN ('submitted','confirmed')
  AND auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid())
  AND ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())) OR public.practice_can_manage_class(w.class_id,auth.uid()))
 ORDER BY w.week_start,w.id;
END $$;
REVOKE EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) TO authenticated,service_role;
NOTIFY pgrst,'reload schema';