-- R4 rollback pro 0147, 0146, 0145 v tomto pořadí. Nespouštěno.
-- Před použitím zálohovat a zastavit aplikaci. Odstraňuje pouze nové objekty R4.
BEGIN;
-- 0147: odstranit projekci historie z portálového příkazu.
DO $rollback$ DECLARE d text;BEGIN
 SELECT pg_get_functiondef('public.practice_portal_command(text,jsonb)'::regprocedure) INTO d;
 d:=replace(d,$old$SELECT dw.id,dw.week_start,dw.status,(SELECT ret.reason FROM public.practice_week_returns ret WHERE ret.week_id=dw.id ORDER BY ret.returned_at DESC LIMIT 1) AS return_reason,(SELECT ret.returned_source FROM public.practice_week_returns ret WHERE ret.week_id=dw.id ORDER BY ret.returned_at DESC LIMIT 1) AS return_source,(SELECT ret.resubmitted_at FROM public.practice_week_returns ret WHERE ret.week_id=dw.id ORDER BY ret.returned_at DESC LIMIT 1) AS return_resubmitted_at,(SELECT jsonb_build_object$old$,$new$SELECT dw.id,dw.week_start,dw.status,(SELECT jsonb_build_object$new$);
 d:=replace(d,$old$FROM public.practice_portal_confirmations cf WHERE cf.week_id=dw.id AND cf.invalidated_at IS NULL) AS confirmation,(SELECT jsonb_build_object('grade',cf.grade,'not_graded',cf.not_graded,'evaluation',cf.evaluation,'responsible_name',cf.responsible_name,'confirmed_hours',cf.confirmed_hours,'created_at',cf.created_at,'invalidated_at',cf.invalidated_at) FROM public.practice_portal_confirmations cf WHERE cf.week_id=dw.id AND cf.invalidated_at IS NOT NULL ORDER BY cf.invalidated_at DESC LIMIT 1) AS invalid_confirmation,$old$,$new$FROM public.practice_portal_confirmations cf WHERE cf.week_id=dw.id) AS confirmation,$new$);
 d:=regexp_replace(d,' IF p_action=''return'' THEN.*? IF p_action=''confirm'' THEN',' IF p_action=''confirm'' THEN');
 d:=replace(d,'EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id=w.id AND invalidated_at IS NULL)','EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id=w.id)');
 EXECUTE d;
END $rollback$;
-- 0146: obnovit frontu R3 se stejným podpisem, bez vrácených týdnů.
DO $rollback$ DECLARE d text;BEGIN
 SELECT pg_get_functiondef('public.my_practice_review_queue(date,date)'::regprocedure) INTO d;
 d:=replace(d,' AND NOT EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=w.id AND ret.returned_at>=r.created_at)','');
 d:=replace(d,' AND cf.invalidated_at IS NULL','');
 d:=replace(d,'w.status=''draft'' AND EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=w.id AND ret.resubmitted_at IS NULL)','false');
 d:=replace(d,'(w.status IN (''submitted'',''confirmed'') OR (false))','w.status IN (''submitted'',''confirmed'')');
 EXECUTE d;
END $rollback$;
DROP FUNCTION public.my_practice_diary_feedback();
DROP FUNCTION public.practice_school_return_week(uuid,text);
DROP FUNCTION public.practice_return_week(uuid,text,text,uuid,text);
CREATE OR REPLACE FUNCTION public.practice_week_has_review(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.practice_week_reviews r WHERE r.week_id=p_week) OR EXISTS(SELECT 1 FROM public.practice_portal_confirmations c WHERE c.week_id=p_week) $$;
CREATE OR REPLACE FUNCTION public.practice_diary_week_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.school_id,NEW.class_id,NEW.student_id,NEW.placement_id,NEW.week_start,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.class_id,OLD.student_id,OLD.placement_id,OLD.week_start,OLD.created_at) THEN RAISE EXCEPTION 'Identitu týdne nelze měnit';END IF;
  IF NEW.student_id=auth.uid() THEN
   IF OLD.status<>'draft' OR NEW.status<>'submitted' OR NEW.confirmed_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id) THEN RAISE EXCEPTION 'Odeslat lze pouze neprázdný rozepsaný týden';END IF;
   IF EXISTS(SELECT 1 FROM generate_series(0,6) AS day_offset WHERE public.practice_diary_day_planned(OLD.class_id,OLD.student_id,OLD.week_start+day_offset) AND NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id AND e.work_date=OLD.week_start+day_offset)) THEN RAISE EXCEPTION 'Před odesláním vyplňte každý plánovaný den praxe';END IF;
   NEW.submitted_at:=now();
  ELSE RAISE EXCEPTION 'Potvrzení provozovnou zatím není dostupné';END IF;
 ELSE
  IF NEW.status<>'draft' OR NEW.submitted_at IS NOT NULL OR NEW.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'Nový týden musí být rozepsaný';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.id=NEW.placement_id AND p.school_id=NEW.school_id AND p.class_id=NEW.class_id AND p.student_id=NEW.student_id AND p.ended_at IS NULL AND p.valid_from<=NEW.week_start+6 AND p.valid_to>=NEW.week_start) THEN RAISE EXCEPTION 'Týden nemá platné přiřazení na pracoviště';END IF;
 END IF;RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.practice_week_review_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE last_id uuid;BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Hodnocení nelze přepisovat ani mazat; zapište opravu s poznámkou';END IF;
 IF NEW.recorded_by IS DISTINCT FROM auth.uid() OR NOT public.practice_review_write(NEW.week_id) THEN RAISE EXCEPTION 'Hodnocení smí zapsat pouze správce aktivní praxe za pracoviště';END IF;
 PERFORM 1 FROM public.practice_diary_weeks WHERE id=NEW.week_id FOR UPDATE;
 SELECT r.id INTO last_id FROM public.practice_week_reviews r WHERE r.week_id=NEW.week_id AND NOT EXISTS(SELECT 1 FROM public.practice_week_reviews next WHERE next.previous_id=r.id) LIMIT 1;
 IF NEW.previous_id IS DISTINCT FROM last_id THEN RAISE EXCEPTION 'Hodnocení se mezitím změnilo. Obnovte přehled';END IF;
 IF last_id IS NOT NULL AND length(trim(NEW.correction_note))=0 THEN RAISE EXCEPTION 'Oprava závazné známky vyžaduje poznámku';END IF;
 IF last_id IS NULL AND length(trim(NEW.correction_note))>0 THEN RAISE EXCEPTION 'První hodnocení nemá poznámku opravy';END IF;
 NEW.created_at:=now();RETURN NEW;
END $$;
ALTER TABLE public.practice_portal_audit DROP CONSTRAINT practice_portal_audit_event_check;
ALTER TABLE public.practice_portal_audit ADD CONSTRAINT practice_portal_audit_event_check CHECK(event IN ('generated','revoked','opened','login','failure','confirmation','logout'));
ALTER TABLE public.practice_week_checks DROP CONSTRAINT practice_week_checks_check;
ALTER TABLE public.practice_week_checks ADD CONSTRAINT practice_week_checks_check CHECK((revoked_at IS NULL AND revoked_by IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL));
DROP INDEX public.practice_portal_confirmations_one_active;
ALTER TABLE public.practice_portal_confirmations ADD CONSTRAINT practice_portal_confirmations_week_id_key UNIQUE(week_id);
ALTER TABLE public.practice_portal_confirmations DROP COLUMN invalidated_at;
DROP TABLE public.practice_week_returns;
NOTIFY pgrst,'reload schema';
COMMIT;
