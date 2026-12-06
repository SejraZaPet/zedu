CREATE TABLE public.practice_attachment_deletions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 attachment_id uuid NOT NULL, entry_id uuid NOT NULL, week_id uuid NOT NULL, school_id uuid NOT NULL,
 deleted_by uuid NOT NULL, deleted_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.practice_attachment_deletions TO authenticated;
GRANT ALL ON public.practice_attachment_deletions TO service_role;
ALTER TABLE public.practice_attachment_deletions ENABLE ROW LEVEL SECURITY;
CREATE POLICY practice_attachment_deletions_read ON public.practice_attachment_deletions FOR SELECT TO authenticated
 USING (NOT public.is_demo_user((select auth.uid())) AND public.is_school_leadership(school_id,(select auth.uid())));

CREATE OR REPLACE FUNCTION public.practice_attachment_delete(p_attachment uuid, p_actor uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE a public.practice_diary_attachments; e public.practice_diary_entries; w public.practice_diary_weeks;
BEGIN
 SELECT * INTO a FROM public.practice_diary_attachments WHERE id=p_attachment;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Příloha není dostupná'; END IF;
 SELECT * INTO e FROM public.practice_diary_entries WHERE id=a.entry_id;
 SELECT * INTO w FROM public.practice_diary_weeks WHERE id=e.week_id FOR UPDATE;
 IF w.id IS NULL OR w.student_id<>p_actor OR e.student_id<>p_actor OR public.is_demo_user(p_actor) OR w.status<>'draft' THEN
  RAISE EXCEPTION 'Přílohu nelze odebrat'; END IF;
 INSERT INTO public.practice_attachment_deletions(attachment_id,entry_id,week_id,school_id,deleted_by)
  VALUES(a.id,e.id,w.id,w.school_id,p_actor);
 DELETE FROM public.practice_diary_attachments WHERE id=a.id;
 RETURN a.object_key;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_attachment_delete(uuid,uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.practice_attachment_delete(uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.practice_attachment_register(p_entry uuid, p_actor uuid, p_key text, p_mime text, p_size integer)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE w public.practice_diary_weeks; e public.practice_diary_entries; result uuid;
BEGIN
 SELECT * INTO e FROM public.practice_diary_entries WHERE id=p_entry;
 SELECT * INTO w FROM public.practice_diary_weeks WHERE id=e.week_id FOR UPDATE;
 IF w.id IS NULL OR w.student_id<>p_actor OR public.is_demo_user(p_actor) OR w.status<>'draft'
 OR NOT public.practice_student_active(p_actor,w.class_id,e.work_date)
 OR NOT public.school_module_active(w.school_id,'practice_diary') THEN RAISE EXCEPTION 'Přílohu nelze uložit'; END IF;
 IF split_part(p_key,'/',1)<>p_entry::text THEN RAISE EXCEPTION 'Neplatná cesta přílohy'; END IF;
 IF p_mime NOT IN ('image/jpeg','image/png','image/webp') OR p_size>10485760 THEN RAISE EXCEPTION 'Nepovolený soubor'; END IF;
 IF (SELECT count(*) FROM public.practice_diary_attachments WHERE entry_id=p_entry)>=3 THEN RAISE EXCEPTION 'K zápisu lze přiložit nejvýše 3 fotky'; END IF;
 INSERT INTO public.practice_diary_attachments(entry_id,uploaded_by,object_key,mime_type,byte_size) VALUES(p_entry,p_actor,p_key,p_mime,p_size) RETURNING id INTO result;
 RETURN result;
END $function$;