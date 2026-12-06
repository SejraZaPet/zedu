CREATE OR REPLACE FUNCTION public.practice_rotation_validate()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_school uuid; v_fields text[];
BEGIN
 IF TG_OP='UPDATE' THEN
  IF OLD.ended_at IS NOT NULL THEN RAISE EXCEPTION 'Historický záznam lze pouze ukončit'; END IF;
  IF TG_TABLE_NAME='practice_placements' THEN
   IF (to_jsonb(NEW)-'ended_at'-'valid_to') IS DISTINCT FROM (to_jsonb(OLD)-'ended_at'-'valid_to') THEN RAISE EXCEPTION 'Přiřazení pracoviště lze pouze zkrátit nebo ukončit'; END IF;
   IF NEW.valid_to>OLD.valid_to OR NEW.valid_to<NEW.valid_from THEN RAISE EXCEPTION 'Přiřazení pracoviště lze pouze zkrátit'; END IF;
   IF NEW.ended_at IS NOT NULL THEN NEW.ended_at:=now(); END IF;
   RETURN NEW;
  END IF;
  IF (to_jsonb(NEW)-'ended_at') IS DISTINCT FROM (to_jsonb(OLD)-'ended_at') OR NEW.ended_at IS NULL THEN RAISE EXCEPTION 'Historický záznam lze pouze ukončit'; END IF;
  NEW.ended_at:=now(); RETURN NEW;
 END IF;
 IF NEW.ended_at IS NOT NULL THEN RAISE EXCEPTION 'Nový záznam nesmí být ukončen'; END IF;
 SELECT c.school_id INTO v_school FROM public.classes c WHERE c.id=NEW.class_id;
 SELECT array_agg(f.field_key) INTO v_fields FROM public.class_practice_fields f WHERE f.class_id=NEW.class_id;
 IF v_school IS NULL OR v_fields IS NULL OR v_school<>NEW.school_id THEN RAISE EXCEPTION 'Třída nemá obor praxe nebo patří do jiné školy'; END IF;
 IF NEW.student_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=NEW.class_id AND m.user_id=NEW.student_id) THEN RAISE EXCEPTION 'Žák není členem třídy'; END IF;
 IF TG_TABLE_NAME='practice_rotation_presets' THEN
  IF cardinality(NEW.weekdays)<>(SELECT count(DISTINCT d) FROM unnest(NEW.weekdays)d) THEN RAISE EXCEPTION 'Dny nesmějí být duplicitní'; END IF;
  IF NEW.fixed_block AND (NEW.week_parity<>'all' OR NEW.weekdays<>ARRAY[1,2,3,4,5,6,7]) THEN RAISE EXCEPTION 'Pevný blok zahrnuje všechny dny bez parity'; END IF;
  PERFORM 1 FROM public.classes WHERE id=NEW.class_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_rotation_presets p WHERE p.class_id=NEW.class_id AND p.student_id IS NOT DISTINCT FROM NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Předvolby pro stejný cíl se překrývají; nejprve ukončete původní'; END IF;
 ELSIF TG_TABLE_NAME='practice_placements' THEN
  IF NOT EXISTS(SELECT 1 FROM public.practice_workplaces w JOIN public.practice_companies c ON c.id=w.company_id WHERE w.id=NEW.workplace_id AND w.school_id=NEW.school_id AND w.field_keys && v_fields AND w.archived_at IS NULL AND c.archived_at IS NULL) THEN RAISE EXCEPTION 'Pracoviště není aktivní ve škole a oboru třídy'; END IF;
  PERFORM 1 FROM public.profiles WHERE id=NEW.student_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.student_id=NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Žák již má pracoviště v tomto období'; END IF;
 END IF;
 RETURN NEW;
END $function$;
NOTIFY pgrst, 'reload schema';