CREATE TABLE public.practice_week_returns(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),week_id uuid NOT NULL REFERENCES public.practice_diary_weeks(id) ON DELETE RESTRICT,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),returned_source text NOT NULL CHECK(returned_source IN ('school','workplace')),
 returned_by uuid,returned_by_name text,returned_at timestamptz NOT NULL DEFAULT now(),resubmitted_at timestamptz
);
GRANT SELECT ON public.practice_week_returns TO authenticated;
GRANT ALL ON public.practice_week_returns TO service_role;
REVOKE ALL ON public.practice_week_returns FROM PUBLIC,anon;
ALTER TABLE public.practice_week_returns ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_week_returns_week_history_idx ON public.practice_week_returns(week_id,returned_at DESC);
CREATE INDEX practice_week_returns_actor_idx ON public.practice_week_returns(returned_by);
CREATE UNIQUE INDEX practice_week_returns_one_open ON public.practice_week_returns(week_id) WHERE resubmitted_at IS NULL;
CREATE POLICY practice_week_returns_manage_read ON public.practice_week_returns FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=week_id AND public.practice_can_manage_class(w.class_id,(select auth.uid()))));
CREATE POLICY demo_guard_practice_week_returns ON public.practice_week_returns AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
ALTER TABLE public.practice_portal_confirmations ADD COLUMN invalidated_at timestamptz;
ALTER TABLE public.practice_portal_confirmations DROP CONSTRAINT practice_portal_confirmations_week_id_key;
CREATE UNIQUE INDEX practice_portal_confirmations_one_active ON public.practice_portal_confirmations(week_id) WHERE invalidated_at IS NULL;
ALTER TABLE public.practice_week_checks DROP CONSTRAINT practice_week_checks_check;
ALTER TABLE public.practice_week_checks ADD CONSTRAINT practice_week_checks_check CHECK((revoked_at IS NULL AND revoked_by IS NULL) OR revoked_at IS NOT NULL);
ALTER TABLE public.practice_portal_audit DROP CONSTRAINT practice_portal_audit_event_check;
ALTER TABLE public.practice_portal_audit ADD CONSTRAINT practice_portal_audit_event_check CHECK(event IN ('generated','revoked','opened','login','failure','confirmation','logout','returned'));
CREATE OR REPLACE FUNCTION public.practice_week_has_review(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_week_reviews r WHERE r.week_id=p_week AND NOT EXISTS(SELECT 1 FROM public.practice_week_returns x WHERE x.week_id=p_week AND x.returned_at>=r.created_at)) OR EXISTS(SELECT 1 FROM public.practice_portal_confirmations c WHERE c.week_id=p_week AND c.invalidated_at IS NULL)
$$;
CREATE FUNCTION public.practice_return_week(p_week uuid,p_reason text,p_source text,p_actor uuid,p_actor_name text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_diary_weeks%ROWTYPE;
BEGIN
 IF p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Uveďte důvod vrácení, nejvýše 2 000 znaků' USING ERRCODE='23514';END IF;
 IF p_source NOT IN ('school','workplace') THEN RAISE EXCEPTION 'Neplatný zdroj vrácení' USING ERRCODE='23514';END IF;
 SELECT * INTO w FROM public.practice_diary_weeks WHERE id=p_week FOR UPDATE;
 IF w.id IS NULL OR w.status NOT IN ('submitted','confirmed') THEN RAISE EXCEPTION 'Vrátit lze pouze odeslaný nebo potvrzený týden';END IF;
 IF p_source='school' AND (auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR p_actor IS DISTINCT FROM auth.uid() OR NOT public.practice_can_manage_class(w.class_id,auth.uid())) THEN RAISE EXCEPTION 'Týden smí vrátit pouze Vedoucí OV oboru nebo vedení školy' USING ERRCODE='42501';END IF;
 IF p_source='workplace' AND auth.uid() IS NOT NULL THEN RAISE EXCEPTION 'Pracoviště musí použít ověřenou portálovou relaci' USING ERRCODE='42501';END IF;
 INSERT INTO public.practice_week_returns(week_id,reason,returned_source,returned_by,returned_by_name) VALUES(p_week,btrim(p_reason),p_source,p_actor,nullif(btrim(coalesce(p_actor_name,'')),''));
 UPDATE public.practice_portal_confirmations SET invalidated_at=now() WHERE week_id=p_week AND invalidated_at IS NULL;
 UPDATE public.practice_week_checks SET revoked_at=now(),revoked_by=p_actor WHERE week_id=p_week AND revoked_at IS NULL;
 IF p_source='school' THEN INSERT INTO public.audit_log(actor_id,action,target_type,target_id,details) VALUES(p_actor,'practice_week_returned','practice_diary_week',p_week,jsonb_build_object('reason',btrim(p_reason),'source',p_source));END IF;
 PERFORM set_config('practice.week_return',p_week::text,true);
 UPDATE public.practice_diary_weeks SET status='draft',confirmed_at=NULL WHERE id=p_week;
 PERFORM set_config('practice.week_return','',true);
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_return_week(uuid,text,text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.practice_return_week(uuid,text,text,uuid,text) TO service_role;
CREATE FUNCTION public.practice_school_return_week(p_week uuid,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.practice_return_week(p_week,p_reason,'school',auth.uid(),NULL);END $$;
REVOKE EXECUTE ON FUNCTION public.practice_school_return_week(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_school_return_week(uuid,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.practice_diary_week_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.school_id,NEW.class_id,NEW.student_id,NEW.placement_id,NEW.week_start,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.class_id,OLD.student_id,OLD.placement_id,OLD.week_start,OLD.created_at) THEN RAISE EXCEPTION 'Identitu týdne nelze měnit'; END IF;
  IF current_setting('practice.week_return',true)=OLD.id::text THEN
   IF OLD.status NOT IN ('submitted','confirmed') OR NEW.status<>'draft' OR NEW.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'Neplatný přechod při vrácení týdne';END IF;
   RETURN NEW;
  END IF;
  IF NEW.student_id=auth.uid() THEN
   IF OLD.status<>'draft' OR NEW.status<>'submitted' OR NEW.confirmed_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id) THEN RAISE EXCEPTION 'Odeslat lze pouze neprázdný rozepsaný týden'; END IF;
   IF EXISTS(SELECT 1 FROM generate_series(0,6) AS day_offset WHERE public.practice_diary_day_planned(OLD.class_id,OLD.student_id,OLD.week_start+day_offset) AND NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id AND e.work_date=OLD.week_start+day_offset)) THEN RAISE EXCEPTION 'Před odesláním vyplňte každý plánovaný den praxe'; END IF;
   UPDATE public.practice_week_returns SET resubmitted_at=now() WHERE week_id=OLD.id AND resubmitted_at IS NULL;
   NEW.submitted_at:=now();
  ELSE RAISE EXCEPTION 'Neplatná změna stavu týdne';END IF;
 ELSE
  IF NEW.status<>'draft' OR NEW.submitted_at IS NOT NULL OR NEW.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'Nový týden musí být rozepsaný'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.id=NEW.placement_id AND p.school_id=NEW.school_id AND p.class_id=NEW.class_id AND p.student_id=NEW.student_id AND p.ended_at IS NULL AND p.valid_from<=NEW.week_start+6 AND p.valid_to>=NEW.week_start) THEN RAISE EXCEPTION 'Týden nemá platné přiřazení na pracoviště'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.practice_week_review_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE last_id uuid;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Hodnocení nelze přepisovat ani mazat; zapište opravu s poznámkou';END IF;
 IF NEW.recorded_by IS DISTINCT FROM auth.uid() OR NOT public.practice_review_write(NEW.week_id) THEN RAISE EXCEPTION 'Hodnocení smí zapsat pouze správce aktivní praxe za pracoviště';END IF;
 PERFORM 1 FROM public.practice_diary_weeks WHERE id=NEW.week_id FOR UPDATE;
 SELECT r.id INTO last_id FROM public.practice_week_reviews r WHERE r.week_id=NEW.week_id AND NOT EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=NEW.week_id AND ret.returned_at>=r.created_at) AND NOT EXISTS(SELECT 1 FROM public.practice_week_reviews next WHERE next.previous_id=r.id) ORDER BY r.created_at DESC LIMIT 1;
 IF NEW.previous_id IS DISTINCT FROM last_id THEN RAISE EXCEPTION 'Hodnocení se mezitím změnilo. Obnovte přehled';END IF;
 IF last_id IS NOT NULL AND length(trim(NEW.correction_note))=0 THEN RAISE EXCEPTION 'Oprava závazné známky vyžaduje poznámku';END IF;
 IF last_id IS NULL AND length(trim(NEW.correction_note))>0 THEN RAISE EXCEPTION 'První hodnocení nemá poznámku opravy';END IF;
 NEW.created_at:=now();RETURN NEW;
END $$;
CREATE FUNCTION public.my_practice_diary_feedback() RETURNS TABLE(week_id uuid,checked boolean,return_reason text,return_source text,returned_at timestamptz,resubmitted_at timestamptz,portal_grade smallint,portal_not_graded boolean,portal_evaluation text,portal_responsible_name text,portal_confirmed_at timestamptz,invalid_grade smallint,invalid_not_graded boolean,invalid_evaluation text,invalid_responsible_name text,invalid_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT w.id,EXISTS(SELECT 1 FROM public.practice_week_checks c WHERE c.week_id=w.id AND c.revoked_at IS NULL),ret.reason,ret.returned_source,ret.returned_at,ret.resubmitted_at,active.grade,active.not_graded,active.evaluation,active.responsible_name,active.created_at,invalid.grade,invalid.not_graded,invalid.evaluation,invalid.responsible_name,invalid.invalidated_at
 FROM public.practice_diary_weeks w
 LEFT JOIN LATERAL(SELECT r.reason,r.returned_source,r.returned_at,r.resubmitted_at FROM public.practice_week_returns r WHERE r.week_id=w.id ORDER BY r.returned_at DESC LIMIT 1) ret ON true
 LEFT JOIN LATERAL(SELECT c.grade,c.not_graded,c.evaluation,c.responsible_name,c.created_at FROM public.practice_portal_confirmations c WHERE c.week_id=w.id AND c.invalidated_at IS NULL ORDER BY c.created_at DESC LIMIT 1) active ON true
 LEFT JOIN LATERAL(SELECT c.grade,c.not_graded,c.evaluation,c.responsible_name,c.invalidated_at FROM public.practice_portal_confirmations c WHERE c.week_id=w.id AND c.invalidated_at IS NOT NULL ORDER BY c.invalidated_at DESC LIMIT 1) invalid ON true
 WHERE w.student_id=auth.uid() AND auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.my_practice_diary_feedback() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_diary_feedback() TO authenticated,service_role;
NOTIFY pgrst,'reload schema';