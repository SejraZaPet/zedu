CREATE OR REPLACE FUNCTION public.practice_notify_week_returned() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_diary_weeks; first_sentence text;
BEGIN
  SELECT * INTO w FROM public.practice_diary_weeks WHERE id=NEW.week_id;
  IF w.id IS NULL THEN RETURN NEW; END IF;
  first_sentence := left(btrim(coalesce(substring(btrim(NEW.reason) from '^[^.!?]*[.!?]?'),'')),300);
  INSERT INTO public.notifications(recipient_id,type,title,body,payload,link)
  VALUES(w.student_id,'warning','Týden od '||to_char(w.week_start,'FMDD. FMMM. YYYY')||' byl vrácen k doplnění',
    nullif(first_sentence,''),jsonb_build_object('kind','practice_week_returned','week_id',w.id,'source',NEW.returned_source),'/student/digitalni-denik');
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.practice_notify_week_returned() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER practice_week_returns_notify AFTER INSERT ON public.practice_week_returns FOR EACH ROW EXECUTE FUNCTION public.practice_notify_week_returned();

CREATE OR REPLACE FUNCTION public.practice_notify_week_confirmed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_diary_weeks;
BEGIN
  SELECT * INTO w FROM public.practice_diary_weeks WHERE id=NEW.week_id;
  IF w.id IS NULL THEN RETURN NEW; END IF;
  INSERT INTO public.notifications(recipient_id,type,title,body,payload,link)
  VALUES(w.student_id,'info','Týden od '||to_char(w.week_start,'FMDD. FMMM. YYYY')||' byl potvrzen',
    CASE WHEN coalesce(NEW.not_graded,false) OR NEW.grade IS NULL THEN 'Hodnocení: N – nehodnoceno' ELSE 'Hodnocení: '||NEW.grade END,
    jsonb_build_object('kind','practice_week_confirmed','week_id',w.id),'/student/digitalni-denik');
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.practice_notify_week_confirmed() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER practice_portal_confirmations_notify AFTER INSERT ON public.practice_portal_confirmations FOR EACH ROW EXECUTE FUNCTION public.practice_notify_week_confirmed();