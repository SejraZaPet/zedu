CREATE TABLE public.practice_employer_contacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),school_id uuid NOT NULL,company_id uuid,workplace_id uuid,
 kind text NOT NULL DEFAULT 'person' CHECK(kind IN ('person','corporate')),
 name text NOT NULL DEFAULT '' CHECK(length(name)<=200 AND name !~ '^[[:space:]]*[=+@-]'),
 role text NOT NULL DEFAULT '' CHECK(length(role)<=120 AND role !~ '^[[:space:]]*[=+@-]'),
 phone text NOT NULL DEFAULT '' CHECK(phone='' OR phone ~ '^\+420[0-9]{9}$'),
 email text NOT NULL DEFAULT '' CHECK(length(email)<=254 AND (email='' OR (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' AND email !~ '^[=+@-]'))),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=1000 AND note !~ '^[[:space:]]*[=+@-]'),
 is_primary boolean NOT NULL DEFAULT false,ended_at timestamptz,created_by uuid NOT NULL DEFAULT auth.uid(),created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((company_id IS NULL)<>(workplace_id IS NULL)),CHECK(kind<>'corporate' OR (company_id IS NOT NULL AND NOT is_primary)),
 FOREIGN KEY(company_id,school_id) REFERENCES public.practice_companies(id,school_id),
 FOREIGN KEY(workplace_id,school_id) REFERENCES public.practice_workplaces(id,school_id)
);
GRANT SELECT ON public.practice_employer_contacts TO authenticated;
GRANT ALL ON public.practice_employer_contacts TO service_role;
REVOKE ALL ON public.practice_employer_contacts FROM PUBLIC,anon;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_employer_contacts FROM authenticated;
ALTER TABLE public.practice_employer_contacts ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_employer_contacts_company_idx ON public.practice_employer_contacts(company_id,school_id);
CREATE INDEX practice_employer_contacts_workplace_idx ON public.practice_employer_contacts(workplace_id,school_id);
CREATE INDEX practice_employer_contacts_school_idx ON public.practice_employer_contacts(school_id);
CREATE INDEX practice_employer_contacts_creator_idx ON public.practice_employer_contacts(created_by);
CREATE UNIQUE INDEX practice_employer_contacts_primary_company_idx ON public.practice_employer_contacts(company_id) WHERE kind='person' AND is_primary AND ended_at IS NULL;
CREATE UNIQUE INDEX practice_employer_contacts_primary_site_idx ON public.practice_employer_contacts(workplace_id) WHERE kind='person' AND is_primary AND ended_at IS NULL;
CREATE UNIQUE INDEX practice_employer_contacts_corporate_idx ON public.practice_employer_contacts(company_id) WHERE kind='corporate' AND ended_at IS NULL;
CREATE POLICY practice_employer_contacts_read ON public.practice_employer_contacts FOR SELECT TO authenticated USING(NOT (select public.is_demo_user((select auth.uid()))) AND CASE WHEN company_id IS NOT NULL THEN public.practice_employer_company(company_id,false) ELSE public.practice_employer_site(workplace_id) END);
CREATE FUNCTION public.save_employer_contact(p_target uuid,p_level text,p_contact jsonb,p_primary boolean DEFAULT false,p_kind text DEFAULT 'person') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s uuid; cid uuid; ph text; em text;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR p_level NOT IN ('company','workplace') OR p_kind NOT IN ('person','corporate') OR (p_kind='corporate' AND p_level<>'company') THEN RAISE EXCEPTION 'Kontakt nelze uložit';END IF;
 IF p_level='company' THEN
  IF NOT public.practice_employer_company(p_target,true) THEN RAISE EXCEPTION 'Nemáte oprávnění upravovat kontakty firmy';END IF;
  SELECT school_id INTO s FROM public.practice_companies WHERE id=p_target AND archived_at IS NULL;
 ELSE
  IF NOT public.practice_employer_site(p_target) THEN RAISE EXCEPTION 'Nemáte oprávnění ke kontaktům pracoviště';END IF;
  SELECT w.school_id INTO s FROM public.practice_workplaces w JOIN public.practice_companies c ON c.id=w.company_id WHERE w.id=p_target AND w.archived_at IS NULL AND c.archived_at IS NULL;
 END IF;
 IF s IS NULL OR p_contact IS NULL OR jsonb_typeof(p_contact)<>'object' OR EXISTS(SELECT 1 FROM jsonb_each(p_contact) WHERE key NOT IN ('contact_name','contact_role','contact_phone','contact_email','contact_note') OR jsonb_typeof(value)<>'string') THEN RAISE EXCEPTION 'Neplatný kontakt';END IF;
 ph:=regexp_replace(COALESCE(p_contact->>'contact_phone',''),'[[:space:]]','','g');IF ph ~ '^[0-9]{9}$' THEN ph:='+420'||ph;END IF;
 IF length(COALESCE(p_contact->>'contact_phone',''))>40 OR (ph<>'' AND ph !~ '^\+420[0-9]{9}$') THEN RAISE EXCEPTION 'Telefon musí mít 9 číslic, případně předvolbu +420';END IF;
 em:=btrim(COALESCE(p_contact->>'contact_email',''));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_level||p_target::text,2));
 IF p_kind='corporate' THEN
  SELECT id INTO cid FROM public.practice_employer_contacts WHERE company_id=p_target AND kind='corporate' AND ended_at IS NULL AND phone=ph AND email=em;
  IF cid IS NOT NULL THEN RETURN cid;END IF;
  UPDATE public.practice_employer_contacts SET ended_at=now() WHERE company_id=p_target AND kind='corporate' AND ended_at IS NULL;
 ELSIF COALESCE(p_primary,false) THEN UPDATE public.practice_employer_contacts SET is_primary=false WHERE kind='person' AND ended_at IS NULL AND ((p_level='company' AND company_id=p_target) OR (p_level='workplace' AND workplace_id=p_target));END IF;
 INSERT INTO public.practice_employer_contacts(school_id,company_id,workplace_id,kind,name,role,phone,email,note,is_primary,created_by)
 VALUES(s,CASE WHEN p_level='company' THEN p_target END,CASE WHEN p_level='workplace' THEN p_target END,p_kind,btrim(COALESCE(p_contact->>'contact_name','')),btrim(COALESCE(p_contact->>'contact_role','')),ph,em,btrim(COALESCE(p_contact->>'contact_note','')),p_kind='person' AND COALESCE(p_primary,false),auth.uid()) RETURNING id INTO cid;
 RETURN cid;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_employer_contact(uuid,text,jsonb,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_employer_contact(uuid,text,jsonb,boolean,text) TO authenticated,service_role;
CREATE FUNCTION public.manage_employer_contact(p_contact uuid,p_action text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.practice_employer_contacts; target uuid; lvl text;
BEGIN
 SELECT * INTO c FROM public.practice_employer_contacts WHERE id=p_contact;
 target:=COALESCE(c.company_id,c.workplace_id);lvl:=CASE WHEN c.company_id IS NOT NULL THEN 'company' ELSE 'workplace' END;
 IF c.id IS NULL OR auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR NOT (CASE WHEN lvl='company' THEN public.practice_employer_company(target,true) ELSE public.practice_employer_site(target) END) THEN RAISE EXCEPTION 'Nemáte oprávnění ke kontaktu';END IF;
 IF EXISTS(SELECT 1 FROM public.practice_companies WHERE id=c.company_id AND archived_at IS NOT NULL) OR EXISTS(SELECT 1 FROM public.practice_workplaces w JOIN public.practice_companies co ON co.id=w.company_id WHERE w.id=c.workplace_id AND (w.archived_at IS NOT NULL OR co.archived_at IS NOT NULL)) THEN RAISE EXCEPTION 'Archivované kontakty nelze upravovat';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(lvl||target::text,2));
 IF p_action='primary' AND c.kind='person' AND c.ended_at IS NULL THEN
  UPDATE public.practice_employer_contacts SET is_primary=false WHERE kind='person' AND ended_at IS NULL AND ((lvl='company' AND company_id=target) OR (lvl='workplace' AND workplace_id=target));
  UPDATE public.practice_employer_contacts SET is_primary=true WHERE id=c.id AND ended_at IS NULL;
 ELSIF p_action='end' THEN UPDATE public.practice_employer_contacts SET ended_at=COALESCE(ended_at,now()),is_primary=false WHERE id=c.id;
 ELSE RAISE EXCEPTION 'Neplatná operace';END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.manage_employer_contact(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_employer_contact(uuid,text) TO authenticated,service_role;
CREATE FUNCTION public.create_employer_workplace_contacts(p_school uuid,p_row jsonb,p_company uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE w uuid; ids uuid[]; co uuid; c jsonb;
BEGIN
 IF p_row IS NULL OR jsonb_typeof(p_row)<>'object' OR octet_length(p_row::text)>1000000 THEN RAISE EXCEPTION 'Neplatné pracoviště';END IF;
 -- Existing creation only receives original fields; old mandatory-name contact validator is not used.
 w:=public.create_practice_workplace_with_contact(p_school,p_row-'contact_name'-'contact_role'-'contact_phone'-'contact_email'-'contact_note'-'company_phone'-'company_email',p_company);
 SELECT company_id INTO co FROM public.practice_workplaces WHERE id=w;
 IF length(btrim(COALESCE(p_row->>'company_phone','')))+length(btrim(COALESCE(p_row->>'company_email','')))>0 THEN
  PERFORM public.save_employer_contact(co,'company',jsonb_build_object('contact_phone',COALESCE(p_row->>'company_phone',''),'contact_email',COALESCE(p_row->>'company_email','')),false,'corporate');
 END IF;
 c:=jsonb_build_object('contact_name',COALESCE(p_row->>'contact_name',''),'contact_role',COALESCE(p_row->>'contact_role',''),'contact_phone',COALESCE(p_row->>'contact_phone',''),'contact_email',COALESCE(p_row->>'contact_email',''),'contact_note',COALESCE(p_row->>'contact_note',''));
 IF EXISTS(SELECT 1 FROM jsonb_each_text(c) WHERE length(btrim(value))>0) THEN PERFORM public.save_employer_contact(w,'workplace',c,true,'person');END IF;
 RETURN w;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_employer_workplace_contacts(uuid,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_employer_workplace_contacts(uuid,jsonb,uuid) TO authenticated,service_role;
CREATE FUNCTION public.import_employer_contacts(p_school uuid,p_rows jsonb) RETURNS uuid[] LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r jsonb; ids uuid[]:=ARRAY[]::uuid[];
BEGIN
 IF p_rows IS NULL OR jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 200 OR octet_length(p_rows::text)>1000000 THEN RAISE EXCEPTION 'Import musí obsahovat 1 až 200 řádků';END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP ids:=array_append(ids,public.create_employer_workplace_contacts(p_school,r));END LOOP;
 RETURN ids;
END $$;
REVOKE EXECUTE ON FUNCTION public.import_employer_contacts(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.import_employer_contacts(uuid,jsonb) TO authenticated,service_role;
CREATE FUNCTION public.practice_invitation_contact_email(p_workplace uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
DECLARE co uuid; result text; found_new boolean;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR NOT public.practice_employer_site(p_workplace) THEN RAISE EXCEPTION 'Nemáte oprávnění k pracovišti';END IF;
 SELECT company_id INTO co FROM public.practice_workplaces WHERE id=p_workplace;
 SELECT email INTO result FROM public.practice_employer_contacts WHERE workplace_id=p_workplace AND kind='person' AND is_primary AND ended_at IS NULL;found_new:=FOUND;
 IF NOT found_new THEN SELECT email INTO result FROM public.practice_workplace_contact_details WHERE workplace_id=p_workplace AND is_primary AND ended_at IS NULL;END IF;
 IF COALESCE(result,'')='' THEN SELECT email INTO result FROM public.practice_employer_contacts WHERE company_id=co AND kind='corporate' AND ended_at IS NULL;END IF;
 RETURN COALESCE(result,'');
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_invitation_contact_email(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_invitation_contact_email(uuid) TO authenticated,service_role;
