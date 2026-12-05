CREATE INDEX practice_contact_details_site_school_idx ON public.practice_workplace_contact_details(workplace_id,school_id);
CREATE FUNCTION public.create_practice_workplace_with_contact(p_school uuid,p_row jsonb,p_company uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE w uuid; ids uuid[]; f text[]; c jsonb;
BEGIN
 IF p_row IS NULL OR jsonb_typeof(p_row)<>'object' OR octet_length(p_row::text)>1000000 THEN RAISE EXCEPTION 'Neplatné pracoviště';END IF;
 IF p_company IS NULL THEN ids:=public.import_practice_workplaces_with_contacts(p_school,jsonb_build_array(p_row));RETURN ids[1];END IF;
 IF NOT public.practice_employer_school(p_school) OR NOT EXISTS(SELECT 1 FROM public.practice_companies WHERE id=p_company AND school_id=p_school AND archived_at IS NULL) THEN RAISE EXCEPTION 'Nemáte oprávnění k firmě';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each_text(p_row) WHERE key IN ('name','address') AND value ~ '^[[:space:]]*[=+@-]') THEN RAISE EXCEPTION 'Vložte prostý text bez vzorců';END IF;
 SELECT array_agg(value) INTO f FROM jsonb_array_elements_text(p_row->'field_keys');
 INSERT INTO public.practice_workplaces(school_id,company_id,name,address,field_keys) VALUES(p_school,p_company,btrim(p_row->>'name'),btrim(COALESCE(p_row->>'address','')),f) RETURNING id INTO w;
 c:=jsonb_build_object('contact_name',COALESCE(p_row->>'contact_name',''),'contact_role',COALESCE(p_row->>'contact_role',''),'contact_phone',COALESCE(p_row->>'contact_phone',''),'contact_email',COALESCE(p_row->>'contact_email',''));
 IF EXISTS(SELECT 1 FROM jsonb_each_text(c) WHERE length(btrim(value))>0) THEN PERFORM public.save_practice_contact(w,c,true);END IF;
 RETURN w;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_practice_workplace_with_contact(uuid,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_practice_workplace_with_contact(uuid,jsonb,uuid) TO authenticated,service_role;
