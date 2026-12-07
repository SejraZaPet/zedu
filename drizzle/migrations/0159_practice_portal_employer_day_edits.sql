CREATE TABLE public.practice_diary_entry_employer_edits(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 entry_id uuid NOT NULL REFERENCES public.practice_diary_entries(id) ON DELETE CASCADE,
 week_id uuid NOT NULL REFERENCES public.practice_diary_weeks(id) ON DELETE CASCADE,
 student_id uuid NOT NULL,
 access_id uuid REFERENCES public.practice_portal_access(id) ON DELETE SET NULL,
 session_id uuid,
 old_time_from time NOT NULL, old_time_to time NOT NULL, old_absent boolean NOT NULL,
 new_time_from time NOT NULL, new_time_to time NOT NULL, new_absent boolean NOT NULL,
 responsible_name text NOT NULL CHECK (length(responsible_name) BETWEEN 2 AND 120),
 note text CHECK (note IS NULL OR length(note)<=1000),
 txid bigint NOT NULL DEFAULT txid_current(),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX practice_diary_entry_employer_edits_entry_idx ON public.practice_diary_entry_employer_edits(entry_id,created_at);
CREATE INDEX practice_diary_entry_employer_edits_week_idx ON public.practice_diary_entry_employer_edits(week_id);
GRANT SELECT ON public.practice_diary_entry_employer_edits TO authenticated;
GRANT ALL ON public.practice_diary_entry_employer_edits TO service_role;
ALTER TABLE public.practice_diary_entry_employer_edits ENABLE ROW LEVEL SECURITY;
CREATE POLICY employer_edits_read ON public.practice_diary_entry_employer_edits FOR SELECT TO authenticated USING (public.practice_diary_read_week(week_id));
CREATE POLICY demo_guard_employer_edits ON public.practice_diary_entry_employer_edits AS RESTRICTIVE FOR ALL TO authenticated USING (NOT (SELECT public.is_demo_user((SELECT auth.uid())))) WITH CHECK (NOT (SELECT public.is_demo_user((SELECT auth.uid()))));

DO $mig$
DECLARE def text; old_part text := 'OR w.status<>''draft'' THEN'; new_part text := 'OR (w.status<>''draft'' AND NOT (TG_OP=''UPDATE'' AND w.status=''submitted'' AND NEW.description=OLD.description AND NEW.work_date=OLD.work_date AND NEW.minor_declared=OLD.minor_declared
   AND EXISTS(SELECT 1 FROM public.practice_diary_entry_employer_edits x WHERE x.entry_id=NEW.id AND x.txid=txid_current() AND x.new_time_from=NEW.time_from AND x.new_time_to=NEW.time_to AND x.new_absent=NEW.absent))) THEN';
BEGIN
 SELECT pg_get_functiondef('public.practice_diary_entry_validate()'::regprocedure) INTO def;
 IF (length(def)-length(replace(def,old_part,'')))/length(old_part)<>1 OR position('employer_edits' in def)>0 THEN RAISE EXCEPTION 'unexpected definition of practice_diary_entry_validate'; END IF;
 EXECUTE replace(def,old_part,new_part);
END $mig$;

DO $mig$
DECLARE def text;
 a1 text := '))::int AS pocet_cekajicich_tydnu';
 a1n text := '))::int AS pocet_cekajicich_tydnu,
    (SELECT count(*) FROM public.practice_diary_weeks dw JOIN public.practice_placements pp ON pp.id=dw.placement_id
      WHERE dw.student_id=p.student_id AND pp.workplace_id=a.workplace_id AND dw.status=''draft''
      AND EXISTS(SELECT 1 FROM public.practice_week_returns ret WHERE ret.week_id=dw.id AND ret.resubmitted_at IS NULL))::int AS pocet_vracenych_tydnu';
 a2 text := '''absent'',e.absent)';
 a2n text := '''absent'',e.absent,''workplace_edits'',(SELECT COALESCE(jsonb_agg(jsonb_build_object(''old_time_from'',x.old_time_from,''old_time_to'',x.old_time_to,''old_absent'',x.old_absent,''new_time_from'',x.new_time_from,''new_time_to'',x.new_time_to,''new_absent'',x.new_absent,''responsible_name'',x.responsible_name,''note'',x.note,''created_at'',x.created_at) ORDER BY x.created_at),''[]''::jsonb) FROM public.practice_diary_entry_employer_edits x WHERE x.entry_id=e.id))';
 a3 text := ' IF p_action=''confirm'' THEN';
 a3n text := ' IF p_action=''edit_day'' THEN
  DECLARE ent public.practice_diary_entries; nf time; nt time; na boolean;
  BEGIN
   SELECT dw.* INTO w FROM public.practice_diary_weeks dw JOIN public.practice_placements p ON p.id=dw.placement_id
    JOIN public.class_members m ON m.class_id=dw.class_id AND m.user_id=dw.student_id
    WHERE dw.id=(p_data->>''week_id'')::uuid AND dw.status=''submitted'' AND p.student_id=dw.student_id AND p.class_id=dw.class_id AND dw.school_id=site.school_id AND p.school_id=site.school_id
    AND p.workplace_id=a.workplace_id AND p.ended_at IS NULL AND today BETWEEN p.valid_from AND p.valid_to AND dw.week_start<=p.valid_to AND dw.week_start+6>=p.valid_from
    AND NOT public.is_demo_user(dw.student_id) AND NOT EXISTS(SELECT 1 FROM public.preview_students ps WHERE ps.student_id=dw.student_id)
    FOR UPDATE OF dw;
   IF w.id IS NULL OR EXISTS(SELECT 1 FROM public.practice_portal_confirmations WHERE week_id=w.id AND invalidated_at IS NULL) THEN RETURN jsonb_build_object(''ok'',false); END IF;
   SELECT * INTO ent FROM public.practice_diary_entries WHERE id=(p_data->>''entry_id'')::uuid AND week_id=w.id AND student_id=w.student_id FOR UPDATE;
   IF ent.id IS NULL THEN RETURN jsonb_build_object(''ok'',false); END IF;
   na := COALESCE((p_data->>''absent'')::boolean,false);
   IF na THEN nf := ent.time_from; nt := ent.time_from;
    IF EXISTS(SELECT 1 FROM public.practice_diary_attachments pa WHERE pa.entry_id=ent.id) OR EXISTS(SELECT 1 FROM public.practice_diary_entries o WHERE o.student_id=ent.student_id AND o.work_date=ent.work_date AND o.id<>ent.id) THEN RETURN jsonb_build_object(''ok'',false); END IF;
   ELSE nf := (p_data->>''time_from'')::time; nt := (p_data->>''time_to'')::time;
    IF nf IS NULL OR nt IS NULL OR nt<=nf THEN RETURN jsonb_build_object(''ok'',false); END IF;
   END IF;
   IF (nf,nt,na) IS NOT DISTINCT FROM (ent.time_from,ent.time_to,ent.absent) THEN RETURN jsonb_build_object(''ok'',false); END IF;
   INSERT INTO public.practice_diary_entry_employer_edits(entry_id,week_id,student_id,access_id,session_id,old_time_from,old_time_to,old_absent,new_time_from,new_time_to,new_absent,responsible_name,note)
    VALUES(ent.id,w.id,w.student_id,a.id,s.id,ent.time_from,ent.time_to,ent.absent,nf,nt,na,p_data->>''responsible_name'',NULLIF(btrim(COALESCE(p_data->>''note'','''')),''''));
   UPDATE public.practice_diary_entries SET time_from=nf,time_to=nt,absent=na WHERE id=ent.id RETURNING * INTO ent;
   RETURN jsonb_build_object(''ok'',true,''edited'',true,''hours'',ent.hours);
  END;
 END IF;
 IF p_action=''confirm'' THEN';
BEGIN
 SELECT pg_get_functiondef('public.practice_portal_command_core(text,jsonb)'::regprocedure) INTO def;
 IF position('pocet_vracenych_tydnu' in def)>0 OR position('edit_day' in def)>0 THEN RAISE EXCEPTION 'already applied'; END IF;
 IF (length(def)-length(replace(def,a1,'')))/length(a1)<>1 OR (length(def)-length(replace(def,a2,'')))/length(a2)<>1 OR (length(def)-length(replace(def,a3,'')))/length(a3)<>1 THEN RAISE EXCEPTION 'unexpected definition of practice_portal_command_core'; END IF;
 EXECUTE replace(replace(replace(def,a1,a1n),a2,a2n),a3,a3n);
END $mig$;