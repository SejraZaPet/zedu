DO $mig$
DECLARE def text; old_part text := 'c.name AS class_name,p.valid_from,p.valid_to
   FROM'; new_part text := 'c.name AS class_name,p.valid_from,p.valid_to,
    (SELECT CASE WHEN rp.fixed_block THEN NULL WHEN rp.week_parity=''odd'' THEN ''liche'' WHEN rp.week_parity=''even'' THEN ''sude'' ELSE ''kazdy'' END
      FROM public.practice_rotation_presets rp WHERE rp.class_id=p.class_id AND rp.ended_at IS NULL AND today BETWEEN rp.valid_from AND rp.valid_to AND (rp.student_id IS NULL OR rp.student_id=p.student_id)
      ORDER BY (rp.student_id IS NOT NULL) DESC, rp.created_at DESC LIMIT 1) AS rezim_rotace,
    (SELECT count(*) FROM public.practice_diary_weeks dw JOIN public.practice_placements pp ON pp.id=dw.placement_id
      WHERE dw.student_id=p.student_id AND pp.workplace_id=a.workplace_id AND dw.status=''submitted''
      AND NOT EXISTS(SELECT 1 FROM public.practice_portal_confirmations pc WHERE pc.week_id=dw.id AND pc.invalidated_at IS NULL)
      AND NOT EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=dw.id AND ret.resubmitted_at IS NULL))::int AS pocet_cekajicich_tydnu
   FROM';
BEGIN
  SELECT pg_get_functiondef('public.practice_portal_command_core(text,jsonb)'::regprocedure) INTO def;
  IF position(old_part in def)=0 OR position('rezim_rotace' in def)>0 THEN RAISE EXCEPTION 'unexpected definition of practice_portal_command_core'; END IF;
  IF (length(def)-length(replace(def,old_part,'')))/length(old_part)<>1 THEN RAISE EXCEPTION 'students select not unique'; END IF;
  EXECUTE replace(def,old_part,new_part);
END $mig$;