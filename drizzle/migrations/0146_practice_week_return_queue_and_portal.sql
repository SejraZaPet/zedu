DROP FUNCTION public.my_practice_review_queue(date,date);
CREATE FUNCTION public.my_practice_review_queue(p_from date,p_to date) RETURNS TABLE(week_id uuid,class_id uuid,school_id uuid,student_id uuid,week_start date,submitted_at timestamptz,reviewed boolean,overdue boolean,grade smallint,not_graded boolean,hours numeric,day_count integer,checked boolean,returned boolean,week_status text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to OR p_to-p_from>366 THEN RAISE EXCEPTION 'Vyberte rozsah nejvýše 366 dnů';END IF;
 RETURN QUERY SELECT w.id,w.class_id,w.school_id,w.student_id,w.week_start,w.submitted_at,rating.rated_at IS NOT NULL,w.submitted_at<now()-interval '7 days' AND rating.rated_at IS NULL,rating.grade,rating.not_graded,COALESCE(summary.hours,0)::numeric,COALESCE(summary.day_count,0)::integer,EXISTS(SELECT 1 FROM public.practice_week_checks c WHERE c.week_id=w.id AND c.revoked_at IS NULL),w.status='draft' AND EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=w.id AND ret.resubmitted_at IS NULL),w.status
 FROM public.practice_diary_weeks w
 LEFT JOIN LATERAL(SELECT COALESCE(sum(e.hours),0) AS hours,count(DISTINCT e.work_date) FILTER(WHERE NOT e.absent) AS day_count FROM public.practice_diary_entries e WHERE e.week_id=w.id AND e.student_id=w.student_id) summary ON true
 LEFT JOIN LATERAL(SELECT rating.grade,rating.not_graded,rating.created_at AS rated_at FROM (
  SELECT r.grade,r.not_graded,r.created_at FROM public.practice_week_reviews r WHERE r.week_id=w.id AND NOT EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=w.id AND ret.returned_at>=r.created_at) AND NOT EXISTS(SELECT 1 FROM public.practice_week_reviews next WHERE next.previous_id=r.id)
  UNION ALL SELECT cf.grade,cf.not_graded,cf.created_at FROM public.practice_portal_confirmations cf WHERE cf.week_id=w.id AND cf.invalidated_at IS NULL
 ) rating ORDER BY rating.created_at DESC LIMIT 1) rating ON true
 WHERE w.week_start BETWEEN p_from AND p_to AND (w.status IN ('submitted','confirmed') OR (w.status='draft' AND EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=w.id AND ret.resubmitted_at IS NULL))) AND auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())) OR public.practice_can_manage_class(w.class_id,auth.uid())) ORDER BY w.week_start,w.id;
END $$;
REVOKE EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) TO authenticated,service_role;
DO $portal$
DECLARE definition text;old_branch text := $fragment$ IF p_action='confirm' THEN$fragment$;new_branch text := $fragment$ IF p_action='return' THEN
  SELECT dw.* INTO w FROM public.practice_diary_weeks dw JOIN public.practice_placements p ON p.id=dw.placement_id JOIN public.class_members m ON m.class_id=dw.class_id AND m.user_id=dw.student_id
   WHERE dw.id=(p_data->>'week_id')::uuid AND dw.status IN ('submitted','confirmed') AND p.student_id=dw.student_id AND p.class_id=dw.class_id AND dw.school_id=site.school_id AND p.school_id=site.school_id AND p.workplace_id=a.workplace_id AND p.ended_at IS NULL AND today BETWEEN p.valid_from AND p.valid_to AND dw.week_start<=p.valid_to AND dw.week_start+6>=p.valid_from AND NOT public.is_demo_user(dw.student_id) AND NOT EXISTS(SELECT 1 FROM public.preview_students ps WHERE ps.student_id=dw.student_id);
  IF w.id IS NULL THEN RETURN jsonb_build_object('ok',false);END IF;
  PERFORM public.practice_return_week(w.id,p_data->>'reason','workplace',NULL,p_data->>'responsible_name');
  INSERT INTO public.practice_portal_audit(access_id,session_id,event,week_id,responsible_name) VALUES(a.id,s.id,'returned',w.id,p_data->>'responsible_name');
  RETURN jsonb_build_object('ok',true,'returned',true);
 END IF;
 IF p_action='confirm' THEN$fragment$;
BEGIN
 SELECT pg_get_functiondef('public.practice_portal_command(text,jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,old_branch,'')))<>length(old_branch) THEN RAISE EXCEPTION 'Neočekávaná větev portálového potvrzení';END IF;
 definition:=replace(definition,old_branch,new_branch);
 definition:=replace(definition,'EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id=w.id)','EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id=w.id AND invalidated_at IS NULL)');
 definition:=replace(definition,'FROM public.practice_portal_confirmations cf WHERE cf.week_id=dw.id) AS confirmation','FROM public.practice_portal_confirmations cf WHERE cf.week_id=dw.id AND cf.invalidated_at IS NULL) AS confirmation');
 EXECUTE definition;
END $portal$;
NOTIFY pgrst,'reload schema';