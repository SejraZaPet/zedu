# Bod 1 – soukromé přílohy

Příprava bez nasazení. Soukromý bucket practice-diary-files, 6 souborů po 10 MiB. Metadata až po bezpečném převodu a uploadu, atomická registrace se zámkem týdne; odeslaný týden nepřijme novou přílohu. Při selhání registrace funkce odstraní pouze vlastní nový objekt z aktuálního požadavku, nikdy dřívější obsah. Žádný přímý klientský upload/read, podepsaný náhled max 60 s přes ověřenou funkci. Třídní bez příloh.

## SQL před aplikací
```sql
CREATE TABLE public.practice_diary_attachments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 entry_id uuid NOT NULL REFERENCES public.practice_diary_entries(id),
 object_key text NOT NULL UNIQUE CHECK(object_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$'),
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 10485760),
 uploaded_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.practice_diary_attachments TO authenticated;
GRANT ALL ON public.practice_diary_attachments TO service_role;
REVOKE ALL ON public.practice_diary_attachments FROM anon;
ALTER TABLE public.practice_diary_attachments ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_attachments_entry_idx ON public.practice_diary_attachments(entry_id,created_at);
CREATE INDEX practice_attachments_actor_idx ON public.practice_diary_attachments(uploaded_by);
CREATE FUNCTION public.practice_attachment_read(p_entry uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id
 WHERE e.id=p_entry AND NOT public.is_demo_user(auth.uid()) AND
 ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid()))
 OR public.is_practice_lead_for_class(w.class_id,auth.uid()) OR public.is_school_leadership(w.school_id,auth.uid())))
$$;
REVOKE ALL ON FUNCTION public.practice_attachment_read(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.practice_attachment_read(uuid) TO authenticated,service_role;
CREATE POLICY practice_attachments_read ON public.practice_diary_attachments FOR SELECT TO authenticated USING(public.practice_attachment_read(entry_id));
CREATE POLICY demo_guard_practice_attachments ON public.practice_diary_attachments AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE FUNCTION public.practice_attachment_register(p_entry uuid,p_actor uuid,p_key text,p_mime text,p_size integer) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_diary_weeks; e public.practice_diary_entries; result uuid;
BEGIN
 SELECT * INTO e FROM public.practice_diary_entries WHERE id=p_entry;
 SELECT * INTO w FROM public.practice_diary_weeks WHERE id=e.week_id FOR UPDATE;
 IF w.id IS NULL OR w.student_id<>p_actor OR public.is_demo_user(p_actor) OR w.status<>'draft'
 OR NOT public.practice_student_active(p_actor,w.class_id,e.work_date)
 OR NOT public.school_module_active(w.school_id,'practice_diary') THEN RAISE EXCEPTION 'Přílohu nelze uložit'; END IF;
 IF split_part(p_key,'/',1)<>p_entry::text THEN RAISE EXCEPTION 'Neplatná cesta přílohy'; END IF;
 IF (SELECT count(*) FROM public.practice_diary_attachments WHERE entry_id=p_entry)>=6 THEN RAISE EXCEPTION 'K zápisu lze přiložit nejvýše 6 souborů'; END IF;
 INSERT INTO public.practice_diary_attachments(entry_id,uploaded_by,object_key,mime_type,byte_size) VALUES(p_entry,p_actor,p_key,p_mime,p_size) RETURNING id INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.practice_attachment_register(uuid,uuid,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.practice_attachment_register(uuid,uuid,text,text,integer) TO service_role;
CREATE POLICY practice_files_no_direct_authenticated ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING(bucket_id<>'practice-diary-files') WITH CHECK(bucket_id<>'practice-diary-files');
CREATE POLICY practice_files_no_direct_anon ON storage.objects AS RESTRICTIVE FOR ALL TO anon USING(bucket_id<>'practice-diary-files') WITH CHECK(bucket_id<>'practice-diary-files');
```

## Rollback (pouze návrh)
Skrýt nové ovládání. Odebrat obě nové bucket-scoped politiky, nové funkce a tabulku pouze po kontrole nulových metadat a nulových souborů a výslovném povolení; nikdy automaticky mazat skutečné přílohy. Soukromý bucket ponechat, pokud obsahuje data.
```sql
DROP POLICY practice_files_no_direct_authenticated ON storage.objects;
DROP POLICY practice_files_no_direct_anon ON storage.objects;
DROP FUNCTION public.practice_attachment_register(uuid,uuid,text,text,integer);
DROP POLICY practice_attachments_read ON public.practice_diary_attachments;
DROP FUNCTION public.practice_attachment_read(uuid);
DROP TABLE public.practice_diary_attachments;
```

## Omezení
Bez nasazení nelze ověřit skutečný upload ani bezpečný náhled. UI nezapínat proti neexistujícímu endpointu. ImageMagick WASM: skutečné dekódování, orientace, strip metadat, omezení paměti/pixelů. PDF pouze validovaný dokument; další antivirová kontrola není zavedena. Testy pouze místní soubory nebo ROLLBACK.

## Výsledek
Migrace 0118 a soukromý bucket vytvořeny. Anon SELECT=false, přímá registrace authenticated=false, metadata 0 / soubory 0. ROLLBACK ověřil šest souborů, odmítnutí sedmého a příloh po odeslání, vlastní žák/OV čte, třídní ne, anon bez práva.

Připravená nenásazená funkce practice-diary-files ověřuje JWT a RLS, dekóduje a znovu kóduje obrázky bez EXIF/GPS, zachovává orientaci, odmítá aktivní PDF a omezuje velikost těla. 6 Deno testů prošlo, Deno check bez chyb; 27 cílených frontendových testů prošlo. Lint bez chyb, 1 varování ref cleanup; automatické sestavení OK. UI existuje za VITE_PRACTICE_FILES_READY (výchozí vypnuto), aby skuteční uživatelé nenarazili na neexistující endpoint.

Neověřeno: nasazený WASM import a paměťové limity Cloud, skutečný upload/signed readback a úplná matice vedení/demo/jiná škola, mobilní náhled PDF. Nasazení zakázané, neprovedené; nejde o hotovou dostupnou službu. Před aktivací nutné tyto průchody dokončit. Přílohy se nikde nepromítají do PDF exportu.
