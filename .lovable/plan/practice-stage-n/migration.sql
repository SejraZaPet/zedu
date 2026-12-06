ALTER TABLE public.practice_diary_entries
  ADD COLUMN absent boolean NOT NULL DEFAULT false;

ALTER TABLE public.practice_diary_entries
  DROP CONSTRAINT practice_diary_entries_check;
ALTER TABLE public.practice_diary_entries
  ADD CONSTRAINT practice_diary_entries_check
  CHECK ((absent AND time_to = time_from) OR (NOT absent AND time_to > time_from));

CREATE OR REPLACE FUNCTION public.practice_diary_entry_validate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 IF EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.student_id=NEW.student_id AND e.work_date=NEW.work_date AND e.id<>NEW.id AND (NEW.absent OR e.absent)) THEN RAISE EXCEPTION 'Nepřítomnost nelze kombinovat s jiným zápisem ve stejný den'; END IF;
 IF NOT NEW.absent AND EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.student_id=NEW.student_id AND e.work_date=NEW.work_date AND e.id<>NEW.id AND NOT e.absent AND e.time_from<NEW.time_to AND e.time_to>NEW.time_from) THEN RAISE EXCEPTION 'Časy zápisů se překrývají'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.practice_diary_week_validate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.school_id,NEW.class_id,NEW.student_id,NEW.placement_id,NEW.week_start,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.class_id,OLD.student_id,OLD.placement_id,OLD.week_start,OLD.created_at) THEN RAISE EXCEPTION 'Identitu týdne nelze měnit'; END IF;
  IF NEW.student_id=auth.uid() THEN
   IF OLD.status<>'draft' OR NEW.status<>'submitted' OR NEW.confirmed_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id) THEN RAISE EXCEPTION 'Odeslat lze pouze neprázdný rozepsaný týden'; END IF;
   IF EXISTS(
    SELECT 1 FROM generate_series(0,6) AS day_offset
    WHERE public.practice_diary_day_planned(OLD.class_id,OLD.student_id,OLD.week_start+day_offset)
      AND NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id AND e.work_date=OLD.week_start+day_offset)
   ) THEN RAISE EXCEPTION 'Před odesláním vyplňte každý plánovaný den praxe'; END IF;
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

ALTER TABLE public.practice_portal_confirmations
  DROP CONSTRAINT practice_portal_confirmations_confirmed_hours_check;
ALTER TABLE public.practice_portal_confirmations
  ADD CONSTRAINT practice_portal_confirmations_confirmed_hours_check CHECK (confirmed_hours>=0);

DROP FUNCTION public.practice_diary_attendance(uuid,date,date);
CREATE FUNCTION public.practice_diary_attendance(p_class uuid,p_from date,p_to date)
RETURNS TABLE(student_id uuid,work_date date,time_from time,time_to time,hours numeric,status text,absent boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.student_id,e.work_date,e.time_from,e.time_to,e.hours,w.status,e.absent
 FROM public.practice_diary_entries e
 JOIN public.practice_diary_weeks w ON w.id=e.week_id
 JOIN public.classes c ON c.id=w.class_id
 WHERE w.class_id=p_class AND p_from<=p_to AND p_to-p_from<=366
   AND e.work_date BETWEEN p_from AND p_to
   AND NOT public.is_demo_user(auth.uid())
   AND public.practice_can_view_attendance(p_class,auth.uid())
 ORDER BY e.work_date,e.time_from
$$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) TO authenticated,service_role;

DO $portal$
DECLARE definition text;
DECLARE old_entries text := $fragment$'id',e.id,'work_date',e.work_date,'time_from',e.time_from,'time_to',e.time_to,'hours',e.hours,'description',e.description$fragment$;
DECLARE new_entries text := $fragment$'id',e.id,'work_date',e.work_date,'time_from',e.time_from,'time_to',e.time_to,'hours',e.hours,'description',e.description,'absent',e.absent$fragment$;
DECLARE old_total text := $fragment$IF total IS NULL OR total<=0 OR total IS DISTINCT FROM (p_data->>'confirmed_hours')::numeric THEN RETURN jsonb_build_object('ok',false); END IF;$fragment$;
DECLARE new_total text := $fragment$IF total IS NULL OR total IS DISTINCT FROM (p_data->>'confirmed_hours')::numeric THEN RETURN jsonb_build_object('ok',false); END IF;$fragment$;
BEGIN
 SELECT pg_get_functiondef('public.practice_portal_command(text,jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,old_entries,'')))<>length(old_entries) THEN RAISE EXCEPTION 'Neočekávaná definice portálových zápisů'; END IF;
 IF (length(definition)-length(replace(definition,old_total,'')))<>length(old_total) THEN RAISE EXCEPTION 'Neočekávaná definice potvrzení hodin'; END IF;
 definition:=replace(definition,old_entries,new_entries);
 definition:=replace(definition,old_total,new_total);
 EXECUTE definition;
END $portal$;
