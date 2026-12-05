CREATE TABLE public.practice_workplace_contact_details (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL, workplace_id uuid NOT NULL,
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 200 AND name !~ '^[[:space:]]*[=+@-]'),
 role text NOT NULL DEFAULT '' CHECK(length(role)<=120 AND role !~ '^[[:space:]]*[=+@-]'),
 phone text NOT NULL DEFAULT '' CHECK(phone='' OR phone ~ '^\+420[0-9]{9}$'),
 email text NOT NULL DEFAULT '' CHECK(length(email)<=254 AND (email='' OR (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' AND email !~ '^[=+@-]'))),
 is_primary boolean NOT NULL DEFAULT false, ended_at timestamptz, created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(workplace_id,school_id) REFERENCES public.practice_workplaces(id,school_id)
);
GRANT SELECT ON public.practice_workplace_contact_details TO authenticated;
GRANT ALL ON public.practice_workplace_contact_details TO service_role;
REVOKE ALL ON public.practice_workplace_contact_details FROM PUBLIC,anon;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_workplace_contact_details FROM authenticated;
ALTER TABLE public.practice_workplace_contact_details ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_contact_details_school_idx ON public.practice_workplace_contact_details(school_id);
CREATE INDEX practice_contact_details_site_idx ON public.practice_workplace_contact_details(workplace_id,created_at);
CREATE INDEX practice_contact_details_creator_idx ON public.practice_workplace_contact_details(created_by);
CREATE UNIQUE INDEX practice_contact_details_primary_idx ON public.practice_workplace_contact_details(workplace_id) WHERE is_primary AND ended_at IS NULL;
CREATE POLICY practice_contact_details_read ON public.practice_workplace_contact_details FOR SELECT TO authenticated USING((select auth.uid()) IS NOT NULL AND NOT (select public.is_demo_user((select auth.uid()))) AND public.practice_employer_site(workplace_id));

CREATE FUNCTION public.save_practice_contact(p_workplace uuid,p_contact jsonb,p_primary boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE site public.practice_workplaces; cid uuid; phone_value text; k text;
BEGIN
 IF auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR NOT public.practice_employer_site(p_workplace) THEN RAISE EXCEPTION 'Nemáte oprávnění ke kontaktům pracoviště';END IF;
 SELECT * INTO site FROM public.practice_workplaces WHERE id=p_workplace;
 IF site.archived_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.practice_companies WHERE id=site.company_id AND archived_at IS NOT NULL) THEN RAISE EXCEPTION 'Archivované pracoviště nelze upravovat';END IF;
 IF p_contact IS NULL OR jsonb_typeof(p_contact)<>'object' OR EXISTS(SELECT 1 FROM jsonb_each(p_contact) WHERE key NOT IN ('contact_name','contact_role','contact_phone','contact_email') OR jsonb_typeof(value)<>'string') THEN RAISE EXCEPTION 'Neplatný kontakt';END IF;
 phone_value:=regexp_replace(COALESCE(p_contact->>'contact_phone',''),'[[:space:]]','','g');
 IF phone_value ~ '^[0-9]{9}$' THEN phone_value:='+420'||phone_value;END IF;
 IF phone_value<>'' AND phone_value !~ '^\+420[0-9]{9}$' THEN RAISE EXCEPTION 'Telefon musí mít 9 číslic, případně předvolbu +420';END IF;
 IF length(COALESCE(p_contact->>'contact_phone',''))>40 THEN RAISE EXCEPTION 'Telefon je příliš dlouhý';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_workplace::text,1));
 IF p_primary THEN UPDATE public.practice_workplace_contact_details SET is_primary=false WHERE workplace_id=p_workplace AND is_primary AND ended_at IS NULL;END IF;
 INSERT INTO public.practice_workplace_contact_details(school_id,workplace_id,name,role,phone,email,is_primary,created_by)
 VALUES(site.school_id,site.id,btrim(p_contact->>'contact_name'),btrim(COALESCE(p_contact->>'contact_role','')),phone_value,btrim(COALESCE(p_contact->>'contact_email','')),COALESCE(p_primary,false),auth.uid()) RETURNING id INTO cid;
 RETURN cid;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_practice_contact(uuid,jsonb,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_practice_contact(uuid,jsonb,boolean) TO authenticated,service_role;

CREATE FUNCTION public.manage_practice_contact(p_contact uuid,p_action text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.practice_workplace_contact_details;
BEGIN
 SELECT * INTO c FROM public.practice_workplace_contact_details WHERE id=p_contact;
 IF c.id IS NULL OR auth.uid() IS NULL OR public.is_demo_user(auth.uid()) OR NOT public.practice_employer_site(c.workplace_id) THEN RAISE EXCEPTION 'Nemáte oprávnění ke kontaktům pracoviště';END IF;
 IF EXISTS(SELECT 1 FROM public.practice_workplaces w JOIN public.practice_companies co ON co.id=w.company_id WHERE w.id=c.workplace_id AND (w.archived_at IS NOT NULL OR co.archived_at IS NOT NULL)) THEN RAISE EXCEPTION 'Archivované pracoviště nelze upravovat';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(c.workplace_id::text,1));
 IF p_action='primary' AND c.ended_at IS NULL THEN
  UPDATE public.practice_workplace_contact_details SET is_primary=false WHERE workplace_id=c.workplace_id AND is_primary AND ended_at IS NULL;
  UPDATE public.practice_workplace_contact_details SET is_primary=true WHERE id=c.id AND ended_at IS NULL;
 ELSIF p_action='end' THEN UPDATE public.practice_workplace_contact_details SET ended_at=COALESCE(ended_at,now()),is_primary=false WHERE id=c.id;
 ELSE RAISE EXCEPTION 'Neplatná operace';END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.manage_practice_contact(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_practice_contact(uuid,text) TO authenticated,service_role;

CREATE FUNCTION public.import_practice_workplaces_with_contacts(p_school uuid,p_rows jsonb) RETURNS uuid[] LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r jsonb; ids uuid[]:=ARRAY[]::uuid[]; batch uuid[]; contact_value jsonb;
BEGIN
 IF p_rows IS NULL OR jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 200 OR octet_length(p_rows::text)>1000000 THEN RAISE EXCEPTION 'Import musí obsahovat 1 až 200 řádků';END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  batch:=public.import_practice_workplaces(p_school,jsonb_build_array(r-'contact_name'-'contact_role'-'contact_phone'-'contact_email'));
  IF cardinality(batch)<>1 THEN RAISE EXCEPTION 'Import pracoviště se nezdařil';END IF;
  contact_value:=jsonb_build_object('contact_name',COALESCE(r->>'contact_name',''),'contact_role',COALESCE(r->>'contact_role',''),'contact_phone',COALESCE(r->>'contact_phone',''),'contact_email',COALESCE(r->>'contact_email',''));
  IF EXISTS(SELECT 1 FROM jsonb_each_text(contact_value) WHERE length(btrim(value))>0) THEN PERFORM public.save_practice_contact(batch[1],contact_value,true);END IF;
  ids:=array_cat(ids,batch);
 END LOOP;
 RETURN ids;
END $$;
REVOKE EXECUTE ON FUNCTION public.import_practice_workplaces_with_contacts(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.import_practice_workplaces_with_contacts(uuid,jsonb) TO authenticated,service_role;
