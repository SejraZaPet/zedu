CREATE TABLE public.practice_diary_weeks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), class_id uuid NOT NULL REFERENCES public.classes(id), student_id uuid NOT NULL,
 placement_id uuid NOT NULL REFERENCES public.practice_placements(id), week_start date NOT NULL CHECK(extract(isodow FROM week_start)=1),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','confirmed')), submitted_at timestamptz, confirmed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(student_id,week_start), UNIQUE(id,student_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_diary_weeks TO authenticated;
GRANT ALL ON public.practice_diary_weeks TO service_role;
REVOKE ALL ON public.practice_diary_weeks FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_diary_weeks FROM authenticated;
ALTER TABLE public.practice_diary_weeks ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_diary_weeks_school_idx ON public.practice_diary_weeks(school_id);
CREATE INDEX practice_diary_weeks_class_idx ON public.practice_diary_weeks(class_id,week_start DESC);
CREATE INDEX practice_diary_weeks_placement_idx ON public.practice_diary_weeks(placement_id);
CREATE TABLE public.practice_diary_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), week_id uuid NOT NULL, student_id uuid NOT NULL, work_date date NOT NULL, time_from time NOT NULL, time_to time NOT NULL,
 description text NOT NULL DEFAULT '' CHECK(length(description)<=10000), minor_declared boolean NOT NULL DEFAULT false,
 hours numeric GENERATED ALWAYS AS (round((extract(epoch FROM (time_to-time_from))/3600)::numeric,2)) STORED,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(time_to>time_from),
 FOREIGN KEY(week_id,student_id) REFERENCES public.practice_diary_weeks(id,student_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_diary_entries TO authenticated;
GRANT ALL ON public.practice_diary_entries TO service_role;
REVOKE ALL ON public.practice_diary_entries FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_diary_entries FROM authenticated;
ALTER TABLE public.practice_diary_entries ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_diary_entries_week_student_idx ON public.practice_diary_entries(week_id,student_id);
CREATE INDEX practice_diary_entries_student_date_idx ON public.practice_diary_entries(student_id,work_date,time_from);
CREATE FUNCTION public.practice_diary_read_week(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND NOT public.is_demo_user(auth.uid()) AND public.school_module_active(w.school_id,'practice_diary') AND ((w.student_id=auth.uid() AND public.practice_rotation_member(w.class_id)) OR public.practice_rotation_manage(w.class_id)))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_read_week(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_read_week(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_diary_edit_week(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND w.student_id=auth.uid() AND w.status='draft' AND NOT public.is_demo_user(auth.uid()) AND public.practice_rotation_member(w.class_id))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_edit_week(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_edit_week(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_diary_week_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.school_id,NEW.class_id,NEW.student_id,NEW.placement_id,NEW.week_start,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.class_id,OLD.student_id,OLD.placement_id,OLD.week_start,OLD.created_at) THEN RAISE EXCEPTION 'Identitu týdne nelze měnit'; END IF;
  IF NEW.student_id=auth.uid() THEN
   IF OLD.status<>'draft' OR NEW.status<>'submitted' OR NEW.confirmed_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id) THEN RAISE EXCEPTION 'Odeslat lze pouze neprázdný rozepsaný týden'; END IF;
   NEW.submitted_at:=now();
  ELSE
   RAISE EXCEPTION 'Potvrzení provozovnou zatím není dostupné';
  END IF;
 ELSE
  IF NEW.status<>'draft' OR NEW.submitted_at IS NOT NULL OR NEW.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'Nový týden musí být rozepsaný'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.id=NEW.placement_id AND p.school_id=NEW.school_id AND p.class_id=NEW.class_id AND p.student_id=NEW.student_id AND p.ended_at IS NULL AND p.valid_from<=NEW.week_start+6 AND p.valid_to>=NEW.week_start) THEN RAISE EXCEPTION 'Týden nemá platné přiřazení na pracoviště'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_week_validate() FROM public,anon,authenticated;
CREATE TRIGGER practice_diary_week_validate BEFORE INSERT OR UPDATE ON public.practice_diary_weeks FOR EACH ROW EXECUTE FUNCTION public.practice_diary_week_validate();
CREATE FUNCTION public.practice_diary_entry_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_diary_weeks;
BEGIN
 IF TG_OP='UPDATE' AND (NEW.id,NEW.week_id,NEW.student_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.week_id,OLD.student_id,OLD.created_at) THEN RAISE EXCEPTION 'Identitu zápisu nelze měnit'; END IF;
 SELECT * INTO w FROM public.practice_diary_weeks WHERE id=NEW.week_id FOR UPDATE;
 IF w.id IS NULL OR w.student_id<>NEW.student_id OR w.status<>'draft' THEN RAISE EXCEPTION 'Týden je zamčený nebo není dostupný'; END IF;
 IF NEW.work_date<w.week_start OR NEW.work_date>w.week_start+6 THEN RAISE EXCEPTION 'Den nepatří do týdne'; END IF;
 IF NOT public.practice_student_active(NEW.student_id,w.class_id,NEW.work_date) THEN RAISE EXCEPTION 'V tento den není praxe aktivní'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.id=w.placement_id AND p.ended_at IS NULL AND p.valid_from<=NEW.work_date AND p.valid_to>=NEW.work_date) THEN RAISE EXCEPTION 'Pro tento den chybí přiřazení na pracoviště'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=NEW.student_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.student_id=NEW.student_id AND e.work_date=NEW.work_date AND e.id<>NEW.id AND e.time_from<NEW.time_to AND e.time_to>NEW.time_from) THEN RAISE EXCEPTION 'Časy zápisů se překrývají'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_entry_validate() FROM public,anon,authenticated;
CREATE TRIGGER practice_diary_entry_validate BEFORE INSERT OR UPDATE ON public.practice_diary_entries FOR EACH ROW EXECUTE FUNCTION public.practice_diary_entry_validate();
CREATE POLICY diary_weeks_read ON public.practice_diary_weeks FOR SELECT TO authenticated USING(public.practice_diary_read_week(id));
CREATE POLICY diary_weeks_insert ON public.practice_diary_weeks FOR INSERT TO authenticated WITH CHECK(student_id=(select auth.uid()) AND public.practice_rotation_member(class_id));
CREATE POLICY diary_weeks_update ON public.practice_diary_weeks FOR UPDATE TO authenticated USING(public.practice_diary_edit_week(id)) WITH CHECK(student_id=(select auth.uid()) AND public.practice_rotation_member(class_id));
CREATE POLICY diary_entries_read ON public.practice_diary_entries FOR SELECT TO authenticated USING(public.practice_diary_read_week(week_id));
CREATE POLICY diary_entries_insert ON public.practice_diary_entries FOR INSERT TO authenticated WITH CHECK(student_id=(select auth.uid()) AND public.practice_diary_edit_week(week_id));
CREATE POLICY diary_entries_update ON public.practice_diary_entries FOR UPDATE TO authenticated USING(student_id=(select auth.uid()) AND public.practice_diary_edit_week(week_id)) WITH CHECK(student_id=(select auth.uid()) AND public.practice_diary_edit_week(week_id));
CREATE POLICY demo_guard_diary_weeks ON public.practice_diary_weeks AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_diary_entries ON public.practice_diary_entries AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE FUNCTION public.my_practice_diary_classes() RETURNS TABLE(class_id uuid,school_id uuid,class_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT DISTINCT c.id,c.school_id,c.name FROM public.classes c JOIN public.class_members m ON m.class_id=c.id WHERE m.user_id=auth.uid() AND NOT public.is_demo_user(auth.uid()) AND public.practice_student_active(auth.uid(),c.id,(now() AT TIME ZONE 'Europe/Prague')::date) ORDER BY c.name
$$;
REVOKE EXECUTE ON FUNCTION public.my_practice_diary_classes() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_diary_classes() TO authenticated,service_role;
CREATE FUNCTION public.practice_diary_attendance(p_class uuid,p_from date,p_to date) RETURNS TABLE(student_id uuid,work_date date,time_from time,time_to time,hours numeric,status text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.student_id,e.work_date,e.time_from,e.time_to,e.hours,w.status FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id JOIN public.classes c ON c.id=w.class_id WHERE w.class_id=p_class AND p_from<=p_to AND p_to-p_from<=366 AND e.work_date BETWEEN p_from AND p_to AND NOT public.is_demo_user(auth.uid()) AND public.school_module_active(c.school_id,'practice_diary') AND public.practice_can_view_attendance(p_class,auth.uid()) ORDER BY e.work_date,e.time_from
$$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) TO authenticated,service_role;