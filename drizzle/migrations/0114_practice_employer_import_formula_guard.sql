CREATE OR REPLACE FUNCTION public.import_practice_workplaces(p_school uuid,p_rows jsonb) RETURNS uuid[] LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r jsonb; c uuid; w uuid; ids uuid[]:=ARRAY[]::uuid[]; f text[];
BEGIN
 IF NOT public.practice_employer_school(p_school) THEN RAISE EXCEPTION 'Nemáte oprávnění ke správě pracovišť'; END IF;
 IF p_rows IS NULL OR jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 200 OR octet_length(p_rows::text)>1000000 THEN RAISE EXCEPTION 'Import musí obsahovat 1 až 200 řádků'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  IF EXISTS(SELECT 1 FROM jsonb_each_text(r) v WHERE v.key=ANY(ARRAY['company_name','registration_number','company_address','name','address']) AND v.value ~ '^[[:space:]]*[=+@-]') THEN RAISE EXCEPTION 'Buňky začínající =, +, - nebo @ nejsou povoleny; vložte prostý text bez vzorců.'; END IF;
  SELECT array_agg(value) INTO f FROM jsonb_array_elements_text(r->'field_keys');
  SELECT id INTO c FROM public.practice_companies WHERE school_id=p_school AND archived_at IS NULL AND CASE WHEN COALESCE(r->>'registration_number','')<>'' THEN registration_number=r->>'registration_number' ELSE registration_number='' AND lower(btrim(name))=lower(btrim(r->>'company_name')) END LIMIT 1;
  IF c IS NULL THEN INSERT INTO public.practice_companies(school_id,name,registration_number,address) VALUES(p_school,r->>'company_name',COALESCE(r->>'registration_number',''),COALESCE(r->>'company_address','')) RETURNING id INTO c; END IF;
  INSERT INTO public.practice_workplaces(school_id,company_id,name,address,field_keys) VALUES(p_school,c,r->>'name',COALESCE(r->>'address',''),f) RETURNING id INTO w;
  ids:=array_append(ids,w);
 END LOOP;
 RETURN ids;
END $$;