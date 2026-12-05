CREATE FUNCTION public.practice_diary_day_planned(p_class uuid,p_student uuid,p_day date) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.practice_rotation_presets; planned boolean:=false; y integer:=extract(year FROM p_day); a integer;b integer;c integer;d integer;e integer;f integer;g integer;h integer;i integer;k integer;l integer;m integer; easter date;
BEGIN
 SELECT * INTO p FROM public.practice_rotation_presets WHERE class_id=p_class AND (student_id IS NULL OR student_id=p_student) AND ended_at IS NULL AND valid_from<=p_day AND valid_to>=p_day ORDER BY (student_id IS NOT NULL) DESC,created_at DESC LIMIT 1;
 IF p.id IS NOT NULL THEN planned:=(p.fixed_block OR extract(isodow FROM p_day)::integer=ANY(p.weekdays)) AND (p.week_parity='all' OR (p.week_parity='even' AND extract(week FROM p_day)::integer%2=0) OR (p.week_parity='odd' AND extract(week FROM p_day)::integer%2=1));END IF;
 IF EXISTS(SELECT 1 FROM public.practice_rotation_exceptions WHERE class_id=p_class AND (student_id IS NULL OR student_id=p_student) AND ended_at IS NULL AND valid_from<=p_day AND valid_to>=p_day AND mode='exclude') THEN planned:=false;
 ELSIF EXISTS(SELECT 1 FROM public.practice_rotation_exceptions WHERE class_id=p_class AND (student_id IS NULL OR student_id=p_student) AND ended_at IS NULL AND valid_from<=p_day AND valid_to>=p_day AND mode='include') THEN planned:=true;END IF;
 IF to_char(p_day,'MM-DD')=ANY(ARRAY['01-01','05-01','05-08','07-05','07-06','09-28','10-28','11-17','12-24','12-25','12-26']) THEN RETURN false;END IF;
 a:=y%19;b:=y/100;c:=y%100;d:=b/4;e:=b%4;f:=(b+8)/25;g:=(b-f+1)/3;h:=(19*a+b-d-g+15)%30;i:=c/4;k:=c%4;l:=(32+2*e+2*i-h-k)%7;m:=(a+11*h+22*l)/451;
 easter:=make_date(y,(h+l-7*m+114)/31,(h+l-7*m+114)%31+1);
 IF p_day=easter-2 OR p_day=easter+1 THEN RETURN false;END IF;
 RETURN planned;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_day_planned(uuid,uuid,date) FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.practice_diary_entry_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_diary_weeks;
BEGIN
 IF TG_OP='UPDATE' AND (NEW.id,NEW.week_id,NEW.student_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.week_id,OLD.student_id,OLD.created_at) THEN RAISE EXCEPTION 'Identitu zápisu nelze měnit'; END IF;
 SELECT * INTO w FROM public.practice_diary_weeks WHERE id=NEW.week_id FOR UPDATE;
 IF w.id IS NULL OR w.student_id<>NEW.student_id OR w.status<>'draft' THEN RAISE EXCEPTION 'Týden je zamčený nebo není dostupný'; END IF;
 IF NEW.work_date<w.week_start OR NEW.work_date>w.week_start+6 THEN RAISE EXCEPTION 'Den nepatří do týdne'; END IF;
 IF NOT public.practice_student_active(NEW.student_id,w.class_id,NEW.work_date) THEN RAISE EXCEPTION 'V tento den není praxe aktivní'; END IF;
 IF NOT public.practice_diary_day_planned(w.class_id,NEW.student_id,NEW.work_date) THEN RAISE EXCEPTION 'Den je mimo turnus praxe nebo připadá na státní svátek'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.id=w.placement_id AND p.ended_at IS NULL AND p.valid_from<=NEW.work_date AND p.valid_to>=NEW.work_date) THEN RAISE EXCEPTION 'Pro tento den chybí přiřazení na pracoviště'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=NEW.student_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.student_id=NEW.student_id AND e.work_date=NEW.work_date AND e.id<>NEW.id AND e.time_from<NEW.time_to AND e.time_to>NEW.time_from) THEN RAISE EXCEPTION 'Časy zápisů se překrývají'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.practice_diary_read_week(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND NOT public.is_demo_user(auth.uid()) AND ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())) OR public.practice_can_manage_class(w.class_id,auth.uid())))
$$;
CREATE OR REPLACE FUNCTION public.practice_diary_attendance(p_class uuid,p_from date,p_to date) RETURNS TABLE(student_id uuid,work_date date,time_from time,time_to time,hours numeric,status text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.student_id,e.work_date,e.time_from,e.time_to,e.hours,w.status FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id JOIN public.classes c ON c.id=w.class_id WHERE w.class_id=p_class AND p_from<=p_to AND p_to-p_from<=366 AND e.work_date BETWEEN p_from AND p_to AND NOT public.is_demo_user(auth.uid()) AND public.practice_can_view_attendance(p_class,auth.uid()) ORDER BY e.work_date,e.time_from
$$;