# Digitální deník – fáze 2: Zaměstnavatelé a pracoviště

## Rozsah
Firmy, pracoviště s více obory, interní kontakty s historií, historie dohod a příprava pozvánek. Bez e-mailů, auth účtů, hesel, přijetí pozvánky a nasazení. Existující tabulky, politiky a data se nemění; AGENTS.md beze změny.

## Přístup a rozhodnutí
- Společný seznam školy; vedoucí OV vidí pracoviště s alespoň jedním svým oborem, vedení/admin školy všechna. Třídní bez souběžné správcovské role nic. Aktivní modul je nutný, demo nic.
- U sdíleného pracoviště může vedoucí upravovat název/adresu a spravovat kontakty/dohody/pozvánky. Obory sdíleného pracoviště mění vedení, nebo vedoucí oprávněný ke všem původním i novým oborům. Sdílenou firmu upravuje vedení nebo správce všech jejích pracovišť.
- Kontakty a dohody se doplňují jako nové řádky; starý řádek lze pouze ukončit. Firmy a pracoviště se archivují. Žádné DELETE pro authenticated.
- CSV nebo vložená tabulka: místní náhled, chyby a duplicity; uložení pouze po samostatném potvrzení, žádné odesílání pozvánek.
- Pozvánka má stavy created/sent/accepted, F2 vytváří jen created. Token 256 bitů, v DB jen SHA-256; platnost 7 dnů, nejvýše 10 příprav/h/pracoviště. Nová příprava zneplatní předchozí nevyužité pozvánky. Token se vrátí jednou a drží jen v paměti obrazovky. Odkaz je připraven pro F2b, nyní jej nelze přijmout.

## F2b – pouze návrh
Jednorázové přijetí v serverové funkci: hash tokenu, atomická spotřeba s kontrolou expiry/revoked/status, rate limit podle IP a hashe bez úniku existence pracoviště; stejná chybová odpověď. Token v URL fragmentu bez osobních údajů, bez analytiky/referrer a bez logování. Účet patří pracovišti, nikoli kontaktní osobě; oddělená vazba účtu s jediným pracovištěm a školou. Teprve F2b vytvoří účet bezpečným serverovým postupem a nové přihlašovací/RLS řešení. Odpovědná osoba zůstává pouze interní historie. Před spuštěním F2b určit reset/předání sdíleného účtu a audit přístupů.

## Ověření
Transakce s ROLLBACK: správce oboru čte/mění svůj obor, jiný obor ne; třídní nečte; jiná škola nečte; demo nečte; neplatné vazby škola–firma–pracoviště selžou; historie neměnná; pozvánka hash/expiry/rotace/limit. Kontrola GRANT/policies/functions a nulových nových tabulek. Unit testy pravidel/importu a prohlížeč na desktopu i telefonu.

## Rizika a zbývající odhad
Kontakty jsou osobní údaje, bez externího zveřejnění. Sdílené účty vyžadují jasné předání/reset ve F2b. Hromadné uložení importu musí být atomické. Přílohy dohod se v F2 neukládají. F2b 20–35, F3 25–40, F4 35–55, F5 25–35, F6 20–35 kreditů; celkem zbývá přibližně 125–200, nikoli zaručená cena.

## SQL před spuštěním
```sql
CREATE TABLE public.practice_companies (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id),
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200), registration_number text NOT NULL DEFAULT '' CHECK (registration_number = '' OR registration_number ~ '^[0-9]{8}$'),
 address text NOT NULL DEFAULT '' CHECK (length(address)<=500), archived_at timestamptz,
 created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,school_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_companies TO authenticated;
GRANT ALL ON public.practice_companies TO service_role;
REVOKE ALL ON public.practice_companies FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_companies FROM authenticated;
ALTER TABLE public.practice_companies ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_companies_school_idx ON public.practice_companies(school_id,created_at DESC);
CREATE INDEX practice_companies_creator_idx ON public.practice_companies(created_by);
CREATE UNIQUE INDEX practice_companies_registration_idx ON public.practice_companies(school_id,registration_number) WHERE registration_number<>'';

CREATE TABLE public.practice_workplaces (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), company_id uuid NOT NULL,
 name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200), address text NOT NULL DEFAULT '' CHECK(length(address)<=500),
 field_keys text[] NOT NULL CHECK(cardinality(field_keys) BETWEEN 1 AND 6 AND array_position(field_keys,NULL) IS NULL AND field_keys <@ ARRAY['hotelnictvi','kombinovane_lyceum','vyrobce_potravin','kuchar_cisnik','podnikani','ekonomika']::text[]),
 archived_at timestamptz, created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,school_id), FOREIGN KEY(company_id,school_id) REFERENCES public.practice_companies(id,school_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_workplaces TO authenticated;
GRANT ALL ON public.practice_workplaces TO service_role;
REVOKE ALL ON public.practice_workplaces FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_workplaces FROM authenticated;
ALTER TABLE public.practice_workplaces ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_workplaces_school_idx ON public.practice_workplaces(school_id,created_at DESC);
CREATE INDEX practice_workplaces_company_idx ON public.practice_workplaces(company_id);
CREATE INDEX practice_workplaces_creator_idx ON public.practice_workplaces(created_by);
CREATE INDEX practice_workplaces_fields_idx ON public.practice_workplaces USING gin(field_keys);

CREATE TABLE public.practice_workplace_contacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), workplace_id uuid NOT NULL,
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 200), contact text NOT NULL DEFAULT '' CHECK(length(contact)<=500),
 valid_from date NOT NULL, valid_to date CHECK(valid_to IS NULL OR valid_to>=valid_from),
 created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(workplace_id,school_id) REFERENCES public.practice_workplaces(id,school_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_workplace_contacts TO authenticated;
GRANT ALL ON public.practice_workplace_contacts TO service_role;
REVOKE ALL ON public.practice_workplace_contacts FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_workplace_contacts FROM authenticated;
ALTER TABLE public.practice_workplace_contacts ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_contacts_school_idx ON public.practice_workplace_contacts(school_id);
CREATE INDEX practice_contacts_workplace_idx ON public.practice_workplace_contacts(workplace_id,valid_from DESC);
CREATE INDEX practice_contacts_creator_idx ON public.practice_workplace_contacts(created_by);

CREATE TABLE public.practice_workplace_agreements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), workplace_id uuid NOT NULL,
 status text NOT NULL CHECK(status IN ('missing','signed')), valid_from date NOT NULL, valid_to date CHECK(valid_to IS NULL OR valid_to>=valid_from),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=2000), created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(workplace_id,school_id) REFERENCES public.practice_workplaces(id,school_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_workplace_agreements TO authenticated;
GRANT ALL ON public.practice_workplace_agreements TO service_role;
REVOKE ALL ON public.practice_workplace_agreements FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_workplace_agreements FROM authenticated;
ALTER TABLE public.practice_workplace_agreements ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_agreements_school_idx ON public.practice_workplace_agreements(school_id);
CREATE INDEX practice_agreements_workplace_idx ON public.practice_workplace_agreements(workplace_id,valid_from DESC,created_at DESC);
CREATE INDEX practice_agreements_creator_idx ON public.practice_workplace_agreements(created_by);

CREATE TABLE public.practice_workplace_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), workplace_id uuid NOT NULL,
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[0-9a-f]{64}$'), expires_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'created' CHECK(status IN ('created','sent','accepted')), sent_at timestamptz, accepted_at timestamptz,
 revoked_at timestamptz, created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(workplace_id,school_id) REFERENCES public.practice_workplaces(id,school_id)
);
GRANT SELECT ON public.practice_workplace_invitations TO authenticated;
GRANT ALL ON public.practice_workplace_invitations TO service_role;
REVOKE ALL ON public.practice_workplace_invitations FROM anon;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_workplace_invitations FROM authenticated;
ALTER TABLE public.practice_workplace_invitations ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_invitations_school_idx ON public.practice_workplace_invitations(school_id);
CREATE INDEX practice_invitations_workplace_idx ON public.practice_workplace_invitations(workplace_id,created_at DESC);
CREATE INDEX practice_invitations_creator_idx ON public.practice_workplace_invitations(created_by);

CREATE FUNCTION public.practice_employer_fields(p_school uuid) RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT COALESCE(array_agg(DISTINCT r.field_key),ARRAY[]::text[]) FROM public.school_staff_roles r
 WHERE r.school_id=p_school AND r.user_id=(select auth.uid()) AND r.role_kind='practice_lead'
 AND r.valid_from <= (now() AT TIME ZONE 'Europe/Prague')::date AND (r.valid_to IS NULL OR r.valid_to >= (now() AT TIME ZONE 'Europe/Prague')::date)
 AND NOT public.is_demo_user((select auth.uid())) AND public.school_module_active(p_school,'practice_diary')
$$;
REVOKE EXECUTE ON FUNCTION public.practice_employer_fields(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_employer_fields(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_employer_leadership(p_school uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user((select auth.uid())) AND public.school_module_active(p_school,'practice_diary')
 AND (public.is_admin() OR public.is_school_leadership(p_school,(select auth.uid())))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_employer_leadership(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_employer_leadership(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_employer_school(p_school uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.practice_employer_leadership(p_school) OR cardinality(public.practice_employer_fields(p_school))>0
$$;
REVOKE EXECUTE ON FUNCTION public.practice_employer_school(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_employer_school(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_employer_site(p_site uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_workplaces w WHERE w.id=p_site AND (public.practice_employer_leadership(w.school_id) OR w.field_keys && public.practice_employer_fields(w.school_id)))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_employer_site(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_employer_site(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_employer_company(p_company uuid,p_edit boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_companies c WHERE c.id=p_company AND public.practice_employer_school(c.school_id)
 AND (public.practice_employer_leadership(c.school_id) OR
 (NOT p_edit AND (c.created_by=(select auth.uid()) OR EXISTS(SELECT 1 FROM public.practice_workplaces w WHERE w.company_id=c.id AND w.field_keys && public.practice_employer_fields(c.school_id)))) OR
 (p_edit AND NOT EXISTS(SELECT 1 FROM public.practice_workplaces w WHERE w.company_id=c.id AND NOT w.field_keys <@ public.practice_employer_fields(c.school_id)) AND
 (c.created_by=(select auth.uid()) OR EXISTS(SELECT 1 FROM public.practice_workplaces w WHERE w.company_id=c.id)))))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_employer_company(uuid,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_employer_company(uuid,boolean) TO authenticated,service_role;

CREATE FUNCTION public.practice_employer_rows_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.school_id,NEW.created_by,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.created_by,OLD.created_at) THEN RAISE EXCEPTION 'Identitu a původ záznamu nelze měnit'; END IF;
  IF TG_TABLE_NAME='practice_workplace_contacts' OR TG_TABLE_NAME='practice_workplace_agreements' THEN
   IF (to_jsonb(NEW)-'valid_to') IS DISTINCT FROM (to_jsonb(OLD)-'valid_to') THEN RAISE EXCEPTION 'Historický záznam lze pouze ukončit'; END IF;
   IF OLD.valid_to IS NOT NULL AND (NEW.valid_to IS NULL OR NEW.valid_to>OLD.valid_to) THEN RAISE EXCEPTION 'Ukončenou platnost nelze prodloužit'; END IF;
  END IF;
  IF TG_TABLE_NAME='practice_workplaces' THEN
   IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN RAISE EXCEPTION 'Firmu pracoviště nelze změnit'; END IF;
   IF NEW.field_keys IS DISTINCT FROM OLD.field_keys AND NOT public.practice_employer_leadership(NEW.school_id) AND NOT (NEW.field_keys <@ public.practice_employer_fields(NEW.school_id) AND OLD.field_keys <@ public.practice_employer_fields(NEW.school_id)) THEN RAISE EXCEPTION 'Obory společného pracoviště mění vedení školy'; END IF;
  END IF;
 END IF;
 IF TG_TABLE_NAME='practice_workplaces' THEN
  IF cardinality(NEW.field_keys)<>(SELECT count(DISTINCT f) FROM unnest(NEW.field_keys) f) THEN RAISE EXCEPTION 'Obory nesmějí být duplicitní'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_employer_rows_validate() FROM public,anon,authenticated;
CREATE TRIGGER practice_companies_validate BEFORE UPDATE ON public.practice_companies FOR EACH ROW EXECUTE FUNCTION public.practice_employer_rows_validate();
CREATE TRIGGER practice_workplaces_validate BEFORE INSERT OR UPDATE ON public.practice_workplaces FOR EACH ROW EXECUTE FUNCTION public.practice_employer_rows_validate();
CREATE TRIGGER practice_contacts_validate BEFORE UPDATE ON public.practice_workplace_contacts FOR EACH ROW EXECUTE FUNCTION public.practice_employer_rows_validate();
CREATE TRIGGER practice_agreements_validate BEFORE UPDATE ON public.practice_workplace_agreements FOR EACH ROW EXECUTE FUNCTION public.practice_employer_rows_validate();

CREATE POLICY companies_select ON public.practice_companies FOR SELECT TO authenticated USING((created_by=(select auth.uid()) AND public.practice_employer_school(school_id)) OR public.practice_employer_company(id,false));
CREATE POLICY companies_insert ON public.practice_companies FOR INSERT TO authenticated WITH CHECK(public.practice_employer_school(school_id) AND created_by=(select auth.uid()));
CREATE POLICY companies_update ON public.practice_companies FOR UPDATE TO authenticated USING(public.practice_employer_company(id,true)) WITH CHECK(public.practice_employer_company(id,true));
CREATE POLICY workplaces_select ON public.practice_workplaces FOR SELECT TO authenticated USING(public.practice_employer_leadership(school_id) OR field_keys && public.practice_employer_fields(school_id));
CREATE POLICY workplaces_insert ON public.practice_workplaces FOR INSERT TO authenticated WITH CHECK(created_by=(select auth.uid()) AND public.practice_employer_company(company_id,false) AND (public.practice_employer_leadership(school_id) OR (cardinality(public.practice_employer_fields(school_id))>0 AND field_keys <@ public.practice_employer_fields(school_id))));
CREATE POLICY workplaces_update ON public.practice_workplaces FOR UPDATE TO authenticated USING(public.practice_employer_site(id)) WITH CHECK(public.practice_employer_leadership(school_id) OR field_keys && public.practice_employer_fields(school_id));
CREATE POLICY contacts_select ON public.practice_workplace_contacts FOR SELECT TO authenticated USING(public.practice_employer_site(workplace_id));
CREATE POLICY contacts_insert ON public.practice_workplace_contacts FOR INSERT TO authenticated WITH CHECK(public.practice_employer_site(workplace_id) AND created_by=(select auth.uid()));
CREATE POLICY contacts_update ON public.practice_workplace_contacts FOR UPDATE TO authenticated USING(public.practice_employer_site(workplace_id)) WITH CHECK(public.practice_employer_site(workplace_id));
CREATE POLICY agreements_select ON public.practice_workplace_agreements FOR SELECT TO authenticated USING(public.practice_employer_site(workplace_id));
CREATE POLICY agreements_insert ON public.practice_workplace_agreements FOR INSERT TO authenticated WITH CHECK(public.practice_employer_site(workplace_id) AND created_by=(select auth.uid()));
CREATE POLICY agreements_update ON public.practice_workplace_agreements FOR UPDATE TO authenticated USING(public.practice_employer_site(workplace_id)) WITH CHECK(public.practice_employer_site(workplace_id));
CREATE POLICY invitations_select ON public.practice_workplace_invitations FOR SELECT TO authenticated USING(public.practice_employer_site(workplace_id));
CREATE POLICY demo_guard_practice_companies ON public.practice_companies AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_practice_workplaces ON public.practice_workplaces AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_practice_contacts ON public.practice_workplace_contacts AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_practice_agreements ON public.practice_workplace_agreements AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_practice_invitations ON public.practice_workplace_invitations AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));

CREATE FUNCTION public.my_practice_employer_schools() RETURNS TABLE(school_id uuid,school_name text,all_fields boolean,field_keys text[]) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT s.id,s.name,public.practice_employer_leadership(s.id),CASE WHEN public.practice_employer_leadership(s.id) THEN ARRAY['hotelnictvi','kombinovane_lyceum','vyrobce_potravin','kuchar_cisnik','podnikani','ekonomika']::text[] ELSE public.practice_employer_fields(s.id) END
 FROM public.schools s WHERE public.practice_employer_school(s.id) ORDER BY s.name
$$;
REVOKE EXECUTE ON FUNCTION public.my_practice_employer_schools() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_employer_schools() TO authenticated,service_role;
CREATE FUNCTION public.prepare_practice_workplace_invitation(p_workplace uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_workplaces; t text; i public.practice_workplace_invitations;
BEGIN
 IF NOT public.practice_employer_site(p_workplace) THEN RAISE EXCEPTION 'Nemáte oprávnění k pracovišti'; END IF;
 SELECT * INTO w FROM public.practice_workplaces WHERE id=p_workplace FOR UPDATE;
 IF w.archived_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.practice_companies WHERE id=w.company_id AND archived_at IS NOT NULL) THEN RAISE EXCEPTION 'Archivované pracoviště nelze pozvat'; END IF;
 IF (SELECT count(*) FROM public.practice_workplace_invitations WHERE workplace_id=p_workplace AND created_at>now()-interval '1 hour')>=10 THEN RAISE EXCEPTION 'Byl dosažen limit přípravy pozvánek. Zkuste to za hodinu'; END IF;
 t:=encode(extensions.gen_random_bytes(32),'hex');
 UPDATE public.practice_workplace_invitations SET revoked_at=now() WHERE workplace_id=p_workplace AND revoked_at IS NULL AND status<>'accepted';
 INSERT INTO public.practice_workplace_invitations(school_id,workplace_id,token_hash,expires_at,created_by) VALUES(w.school_id,w.id,encode(extensions.digest(t,'sha256'),'hex'),now()+interval '7 days',auth.uid()) RETURNING * INTO i;
 RETURN jsonb_build_object('id',i.id,'token',t,'expires_at',i.expires_at);
END $$;
REVOKE EXECUTE ON FUNCTION public.prepare_practice_workplace_invitation(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.prepare_practice_workplace_invitation(uuid) TO authenticated,service_role;

CREATE UNIQUE INDEX practice_workplaces_name_idx ON public.practice_workplaces(company_id,lower(btrim(name)),lower(btrim(address)));
CREATE FUNCTION public.import_practice_workplaces(p_school uuid,p_rows jsonb) RETURNS uuid[] LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r jsonb; c uuid; w uuid; ids uuid[]:=ARRAY[]::uuid[]; f text[];
BEGIN
 IF NOT public.practice_employer_school(p_school) THEN RAISE EXCEPTION 'Nemáte oprávnění ke správě pracovišť'; END IF;
 IF jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows) NOT BETWEEN 1 AND 200 OR octet_length(p_rows::text)>1000000 THEN RAISE EXCEPTION 'Import musí obsahovat 1 až 200 řádků'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  SELECT array_agg(value) INTO f FROM jsonb_array_elements_text(r->'field_keys');
  SELECT id INTO c FROM public.practice_companies WHERE school_id=p_school AND archived_at IS NULL AND
   CASE WHEN COALESCE(r->>'registration_number','')<>'' THEN registration_number=r->>'registration_number' ELSE registration_number='' AND lower(btrim(name))=lower(btrim(r->>'company_name')) END LIMIT 1;
  IF c IS NULL THEN
   INSERT INTO public.practice_companies(school_id,name,registration_number,address) VALUES(p_school,r->>'company_name',COALESCE(r->>'registration_number',''),COALESCE(r->>'company_address','')) RETURNING id INTO c;
  END IF;
  INSERT INTO public.practice_workplaces(school_id,company_id,name,address,field_keys) VALUES(p_school,c,r->>'name',COALESCE(r->>'address',''),f) RETURNING id INTO w;
  ids:=array_append(ids,w);
 END LOOP;
 RETURN ids;
END $$;
REVOKE EXECUTE ON FUNCTION public.import_practice_workplaces(uuid,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.import_practice_workplaces(uuid,jsonb) TO authenticated,service_role;

```

## Rollback – pouze návrh, nespouštět
### Doplnění 4. 12. 2026: přesné složené FK indexy
Schválené výkonnostní doplnění bez změny oprávnění nebo dat:
```sql
CREATE INDEX practice_workplaces_company_school_idx ON public.practice_workplaces(company_id,school_id);
CREATE INDEX practice_contacts_workplace_school_idx ON public.practice_workplace_contacts(workplace_id,school_id);
CREATE INDEX practice_agreements_workplace_school_idx ON public.practice_workplace_agreements(workplace_id,school_id);
CREATE INDEX practice_invitations_workplace_school_idx ON public.practice_workplace_invitations(workplace_id,school_id);
```
Samostatný rollback indexů (jen návrh):
```sql
DROP INDEX public.practice_workplaces_company_school_idx;
DROP INDEX public.practice_contacts_workplace_school_idx;
DROP INDEX public.practice_agreements_workplace_school_idx;
DROP INDEX public.practice_invitations_workplace_school_idx;
```

```sql
DROP FUNCTION public.import_practice_workplaces(uuid,jsonb);
DROP FUNCTION public.prepare_practice_workplace_invitation(uuid);
DROP FUNCTION public.my_practice_employer_schools();
DROP TABLE public.practice_workplace_invitations;
DROP TABLE public.practice_workplace_agreements;
DROP TABLE public.practice_workplace_contacts;
DROP TABLE public.practice_workplaces;
DROP TABLE public.practice_companies;
DROP FUNCTION public.practice_employer_rows_validate();
DROP FUNCTION public.practice_employer_company(uuid,boolean);
DROP FUNCTION public.practice_employer_site(uuid);
DROP FUNCTION public.practice_employer_school(uuid);
DROP FUNCTION public.practice_employer_leadership(uuid);
DROP FUNCTION public.practice_employer_fields(uuid);
```
Rollback je destruktivní a vyžaduje nové výslovné schválení; nesmí odstranit skutečná data.

## Stav po migraci – zastaveno před obrazovkami
- SQL výše aplikováno byte-for-byte jako 0106_practice_employers_phase_two.sql; žádný zásah do existujících tabulek/politik/dat.
- Transakční smoke test s ROLLBACK prošel: firma/pracoviště a kontakt/dohoda, odmítnutí cizí školy, nepovoleného a duplicitního oboru, neměnnost historie a zákaz prodloužení ukončené historie; bez aktivního modulu authenticated nečte žádnou z pěti tabulek a RPC škol je prázdné.
- Kontrola katalogu: RLS zapnuto, 18 politik včetně pěti RESTRICTIVE demo_guard; anon nemá SELECT/INSERT/UPDATE/DELETE ani EXECUTE, authenticated nemá DELETE, pozvánky jen SELECT (příprava přes RPC), trigger nemá API EXECUTE; service_role má plná práva. Všechny nové tabulky po ROLLBACK mají 0 řádků. Automatické sestavení OK.
- Drobné opravy SQL při testech nebyly potřeba. Výkonnostní poradce hlásí čtyři chybějící přesné složené FK indexy (existují indexy vedoucích FK sloupců); žádné oprávnění se kvůli tomu neměnilo.
- Blokace: school_modules má 0 řádků a school_staff_roles obsahuje jen jedno skutečné přiřazení třídního, žádného vedoucího OV. Bez aktivního modulu a rolí nelze otestovat povolené větve RLS ani skutečné UI uložení. Dosavadní nastavení se nesmí měnit bez rozhodnutí, proto obrazovky/import UI a unit/browser testy zatím neimplementovány.
- Ke schválení pouze testovací příprava: dočasné INSERT řádků school_modules a school_staff_roles (F1), případně school_leadership_delegates pro test vedení, vše v jediné transakci s ROLLBACK; bez UPDATE/DELETE existujících řádků, změn RLS, účtů a nasazení. Pro prohlížeč je nutná oddělená bezpečná testovací strategie bez ponechaných řádků (simulace odpovědí nestačí jako důkaz ostrého toku).
