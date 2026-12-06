CREATE TABLE public.practice_week_checks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 week_id uuid NOT NULL REFERENCES public.practice_diary_weeks(id) ON DELETE RESTRICT,
 checked_by uuid NOT NULL,
 checked_at timestamptz NOT NULL DEFAULT now(),
 revoked_at timestamptz,
 revoked_by uuid,
 CHECK((revoked_at IS NULL AND revoked_by IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL))
);
GRANT SELECT ON public.practice_week_checks TO authenticated;
GRANT ALL ON public.practice_week_checks TO service_role;
REVOKE ALL ON public.practice_week_checks FROM PUBLIC,anon;
ALTER TABLE public.practice_week_checks ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_week_checks_week_history_idx ON public.practice_week_checks(week_id,checked_at DESC);
CREATE INDEX practice_week_checks_actor_idx ON public.practice_week_checks(checked_by);
CREATE UNIQUE INDEX practice_week_checks_one_active ON public.practice_week_checks(week_id) WHERE revoked_at IS NULL;
CREATE POLICY practice_week_checks_manage_read ON public.practice_week_checks FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=week_id AND public.practice_can_manage_class(w.class_id,auth.uid())));
CREATE POLICY demo_guard_practice_week_checks ON public.practice_week_checks AS RESTRICTIVE FOR ALL TO authenticated USING(NOT public.is_demo_user(auth.uid())) WITH CHECK(NOT public.is_demo_user(auth.uid()));
CREATE FUNCTION public.practice_week_has_review(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_week_reviews r WHERE r.week_id=p_week) OR EXISTS(SELECT 1 FROM public.practice_portal_confirmations c WHERE c.week_id=p_week)
$$;
REVOKE EXECUTE ON FUNCTION public.practice_week_has_review(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.practice_week_has_review(uuid) TO service_role;
CREATE FUNCTION public.practice_week_checks_set(p_week_ids uuid[],p_checked boolean) RETURNS TABLE(week_id uuid,changed boolean,reason text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid;v_week public.practice_diary_weeks%ROWTYPE;v_count integer;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) THEN RAISE EXCEPTION 'Kontrola týdnů není dostupná' USING ERRCODE='42501';END IF;
 IF p_week_ids IS NULL OR cardinality(p_week_ids)=0 THEN RAISE EXCEPTION 'Vyberte alespoň jeden týden' USING ERRCODE='23514';END IF;
 SELECT count(DISTINCT x) INTO v_count FROM unnest(p_week_ids) x;
 IF v_count>200 THEN RAISE EXCEPTION 'Najednou lze označit nejvýše 200 týdnů' USING ERRCODE='23514';END IF;
 FOR v_id IN SELECT DISTINCT x FROM unnest(p_week_ids) x LOOP
  SELECT * INTO v_week FROM public.practice_diary_weeks w WHERE w.id=v_id FOR UPDATE;
  IF v_week.id IS NULL OR NOT public.practice_can_manage_class(v_week.class_id,auth.uid()) THEN
   RETURN QUERY SELECT v_id,false,'Nemáte oprávnění ke kontrole tohoto týdne.';CONTINUE;
  END IF;
  IF p_checked THEN
   IF v_week.status NOT IN ('submitted','confirmed') OR NOT public.practice_week_has_review(v_id) THEN
    RETURN QUERY SELECT v_id,false,'Nemá hodnocení pracoviště.';CONTINUE;
   END IF;
   IF EXISTS(SELECT 1 FROM public.practice_week_checks c WHERE c.week_id=v_id AND c.revoked_at IS NULL) THEN
    RETURN QUERY SELECT v_id,false,'Už je zkontrolováno.';CONTINUE;
   END IF;
   INSERT INTO public.practice_week_checks(week_id,checked_by) VALUES(v_id,auth.uid());
   RETURN QUERY SELECT v_id,true,'Zkontrolováno.';
  ELSE
   UPDATE public.practice_week_checks c SET revoked_at=now(),revoked_by=auth.uid() WHERE c.week_id=v_id AND c.revoked_at IS NULL;
   IF FOUND THEN RETURN QUERY SELECT v_id,true,'Kontrola byla zrušena.';ELSE RETURN QUERY SELECT v_id,false,'Týden není zkontrolován.';END IF;
  END IF;
 END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_week_checks_set(uuid[],boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_week_checks_set(uuid[],boolean) TO authenticated,service_role;
CREATE FUNCTION public.my_practice_week_checked(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(
  SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND
  ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())) OR public.practice_can_manage_class(w.class_id,auth.uid()))
 ) AND EXISTS(SELECT 1 FROM public.practice_week_checks c WHERE c.week_id=p_week AND c.revoked_at IS NULL)
$$;
REVOKE EXECUTE ON FUNCTION public.my_practice_week_checked(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_week_checked(uuid) TO authenticated,service_role;
DROP FUNCTION public.my_practice_review_queue(date,date);
CREATE FUNCTION public.my_practice_review_queue(p_from date,p_to date)
RETURNS TABLE(week_id uuid,class_id uuid,school_id uuid,student_id uuid,week_start date,submitted_at timestamptz,reviewed boolean,overdue boolean,grade smallint,not_graded boolean,hours numeric,day_count integer,checked boolean,returned boolean,week_status text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to OR p_to-p_from>366 THEN RAISE EXCEPTION 'Vyberte rozsah nejvýše 366 dnů';END IF;
 RETURN QUERY
 SELECT w.id,w.class_id,w.school_id,w.student_id,w.week_start,w.submitted_at,
  rating.rated_at IS NOT NULL AS reviewed,w.submitted_at<now()-interval '7 days' AND rating.rated_at IS NULL AS overdue,
  rating.grade,rating.not_graded,COALESCE(summary.hours,0)::numeric AS hours,COALESCE(summary.day_count,0)::integer AS day_count,
  EXISTS(SELECT 1 FROM public.practice_week_checks c WHERE c.week_id=w.id AND c.revoked_at IS NULL) AS checked,false AS returned,w.status AS week_status
 FROM public.practice_diary_weeks w
 LEFT JOIN LATERAL(SELECT COALESCE(sum(e.hours),0) AS hours,count(DISTINCT e.work_date) FILTER(WHERE NOT e.absent) AS day_count FROM public.practice_diary_entries e WHERE e.week_id=w.id AND e.student_id=w.student_id) summary ON true
 LEFT JOIN LATERAL(SELECT rating.grade,rating.not_graded,rating.created_at AS rated_at FROM (
   SELECT r.grade,r.not_graded,r.created_at FROM public.practice_week_reviews r WHERE r.week_id=w.id AND NOT EXISTS(SELECT 1 FROM public.practice_week_reviews next WHERE next.previous_id=r.id)
   UNION ALL SELECT cf.grade,cf.not_graded,cf.created_at FROM public.practice_portal_confirmations cf WHERE cf.week_id=w.id
  ) rating ORDER BY rating.created_at DESC LIMIT 1) rating ON true
 WHERE w.week_start BETWEEN p_from AND p_to AND w.status IN ('submitted','confirmed') AND auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid())
  AND ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())) OR public.practice_can_manage_class(w.class_id,auth.uid()))
 ORDER BY w.week_start,w.id;
END $$;
REVOKE EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) TO authenticated,service_role;
NOTIFY pgrst,'reload schema';