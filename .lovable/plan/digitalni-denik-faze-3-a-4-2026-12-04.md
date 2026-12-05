# Digitální deník – F3 a F4

## F3
Nové historické předvolby (třída/žák), přiřazení žáka na pracoviště a výjimky. Žádný zásah do existujících řádků nebo RLS. Správa jen vedoucí OV/vedení s aktivním modulem. Žák čte své přiřazení a platné předvolby; třídní nečte zaměstnavatele. Historie append-only, lze ukončit nové řádky. Překrývající se předvolby stejného cíle a souběžná pracoviště žáka odmítnuty. Jednotlivá žákovská předvolba má přednost před třídní, exclude před include, školní volno před vším. Pevný blok = všechny kalendářní dny rozsahu; české svátky se vyřadí.

### Čekající část školních dnů
Školní prázdniny/ředitelské volno zatím nemají spuštěné úložiště ani RPC. Nepouštět starou přílohu bez jednoznačného schválení; čistý generátor přijímá školní dny přes school-days.ts a předvyplní české svátky. Bez zdroje ručního volna nemůže automaticky respektovat skutečné školní prázdniny. Tento blok nebrání předvolbám/přiřazení a deníku.

## F4
Soukromé týdny a dny žáka, serverová kontrola OD–DO/překryvů, odeslání týdne atomicky zamkne zápisy. Potvrzení provozovnou vyžaduje účty F2b, které jsou zakázané: potvrzovací cesta zůstane zamčená bez oprávnění, žádné náhradní potvrzování školou. Přílohy soukromé, pouze vlastní žák + oprávnění vedoucí/vedení; třídní pouze časy/stav přes omezené RPC. Nezletilost volitelně zadaná žákem, upozornění při více než 8h/den je orientační, nikoli právní záruka. Žádné AI/e-maily/push.

## SQL F3 před spuštěním
```sql
CREATE TABLE public.practice_rotation_presets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), class_id uuid NOT NULL REFERENCES public.classes(id), student_id uuid,
 valid_from date NOT NULL, valid_to date NOT NULL, weekdays integer[] NOT NULL, week_parity text NOT NULL DEFAULT 'all' CHECK(week_parity IN ('all','even','odd')), fixed_block boolean NOT NULL DEFAULT false,
 note text NOT NULL DEFAULT '' CHECK(length(note)<=1000), ended_at timestamptz, created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(valid_to>=valid_from AND valid_to-valid_from<=730), CHECK(cardinality(weekdays) BETWEEN 1 AND 7 AND weekdays <@ ARRAY[1,2,3,4,5,6,7] AND array_position(weekdays,NULL) IS NULL)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_rotation_presets TO authenticated;
GRANT ALL ON public.practice_rotation_presets TO service_role;
REVOKE ALL ON public.practice_rotation_presets FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_rotation_presets FROM authenticated;
ALTER TABLE public.practice_rotation_presets ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_rotation_presets_class_idx ON public.practice_rotation_presets(class_id,valid_from);
CREATE INDEX practice_rotation_presets_school_idx ON public.practice_rotation_presets(school_id);
CREATE INDEX practice_rotation_presets_student_idx ON public.practice_rotation_presets(student_id,valid_from);
CREATE INDEX practice_rotation_presets_creator_idx ON public.practice_rotation_presets(created_by);
CREATE TABLE public.practice_placements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), class_id uuid NOT NULL REFERENCES public.classes(id), student_id uuid NOT NULL,
 workplace_id uuid NOT NULL, valid_from date NOT NULL, valid_to date NOT NULL, note text NOT NULL DEFAULT '' CHECK(length(note)<=1000), ended_at timestamptz,
 created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), CHECK(valid_to>=valid_from AND valid_to-valid_from<=730),
 FOREIGN KEY(workplace_id,school_id) REFERENCES public.practice_workplaces(id,school_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_placements TO authenticated;
GRANT ALL ON public.practice_placements TO service_role;
REVOKE ALL ON public.practice_placements FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_placements FROM authenticated;
ALTER TABLE public.practice_placements ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_placements_class_idx ON public.practice_placements(class_id,valid_from);
CREATE INDEX practice_placements_school_idx ON public.practice_placements(school_id);
CREATE INDEX practice_placements_student_idx ON public.practice_placements(student_id,valid_from);
CREATE INDEX practice_placements_workplace_idx ON public.practice_placements(workplace_id,school_id);
CREATE INDEX practice_placements_creator_idx ON public.practice_placements(created_by);
CREATE TABLE public.practice_rotation_exceptions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), class_id uuid NOT NULL REFERENCES public.classes(id), student_id uuid,
 valid_from date NOT NULL, valid_to date NOT NULL, mode text NOT NULL CHECK(mode IN ('include','exclude')), note text NOT NULL CHECK(length(btrim(note)) BETWEEN 1 AND 1000), ended_at timestamptz,
 created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), CHECK(valid_to>=valid_from AND valid_to-valid_from<=730)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_rotation_exceptions TO authenticated;
GRANT ALL ON public.practice_rotation_exceptions TO service_role;
REVOKE ALL ON public.practice_rotation_exceptions FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_rotation_exceptions FROM authenticated;
ALTER TABLE public.practice_rotation_exceptions ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_rotation_exceptions_class_idx ON public.practice_rotation_exceptions(class_id,valid_from);
CREATE INDEX practice_rotation_exceptions_school_idx ON public.practice_rotation_exceptions(school_id);
CREATE INDEX practice_rotation_exceptions_student_idx ON public.practice_rotation_exceptions(student_id,valid_from);
CREATE INDEX practice_rotation_exceptions_creator_idx ON public.practice_rotation_exceptions(created_by);
CREATE FUNCTION public.practice_rotation_manage(p_class uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(SELECT 1 FROM public.classes c WHERE c.id=p_class AND public.school_module_active(c.school_id,'practice_diary') AND public.practice_can_manage_class(c.id,auth.uid()))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_rotation_manage(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_rotation_manage(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_rotation_member(p_class uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(SELECT 1 FROM public.classes c JOIN public.class_members m ON m.class_id=c.id WHERE c.id=p_class AND m.user_id=auth.uid() AND public.school_module_active(c.school_id,'practice_diary'))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_rotation_member(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_rotation_member(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_rotation_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_school uuid; v_field text;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-'ended_at') IS DISTINCT FROM (to_jsonb(OLD)-'ended_at') OR OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL THEN RAISE EXCEPTION 'Historický záznam lze pouze ukončit'; END IF;
  NEW.ended_at:=now(); RETURN NEW;
 END IF;
 IF NEW.ended_at IS NOT NULL THEN RAISE EXCEPTION 'Nový záznam nesmí být ukončen'; END IF;
 SELECT c.school_id,f.field_key INTO v_school,v_field FROM public.classes c JOIN public.class_practice_fields f ON f.class_id=c.id WHERE c.id=NEW.class_id;
 IF v_school IS NULL OR v_field IS NULL OR v_school<>NEW.school_id THEN RAISE EXCEPTION 'Třída nemá obor praxe nebo patří do jiné školy'; END IF;
 IF NEW.student_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=NEW.class_id AND m.user_id=NEW.student_id) THEN RAISE EXCEPTION 'Žák není členem třídy'; END IF;
 IF TG_TABLE_NAME='practice_rotation_presets' THEN
  IF cardinality(NEW.weekdays)<>(SELECT count(DISTINCT d) FROM unnest(NEW.weekdays)d) THEN RAISE EXCEPTION 'Dny nesmějí být duplicitní'; END IF;
  IF NEW.fixed_block AND (NEW.week_parity<>'all' OR NEW.weekdays<>ARRAY[1,2,3,4,5,6,7]) THEN RAISE EXCEPTION 'Pevný blok zahrnuje všechny dny bez parity'; END IF;
  PERFORM 1 FROM public.classes WHERE id=NEW.class_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_rotation_presets p WHERE p.class_id=NEW.class_id AND p.student_id IS NOT DISTINCT FROM NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Předvolby pro stejný cíl se překrývají; nejprve ukončete původní'; END IF;
 ELSIF TG_TABLE_NAME='practice_placements' THEN
  IF NOT EXISTS(SELECT 1 FROM public.practice_workplaces w JOIN public.practice_companies c ON c.id=w.company_id WHERE w.id=NEW.workplace_id AND w.school_id=NEW.school_id AND v_field=ANY(w.field_keys) AND w.archived_at IS NULL AND c.archived_at IS NULL) THEN RAISE EXCEPTION 'Pracoviště není aktivní ve škole a oboru třídy'; END IF;
  PERFORM 1 FROM public.profiles WHERE id=NEW.student_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.student_id=NEW.student_id AND p.ended_at IS NULL AND daterange(p.valid_from,p.valid_to,'[]') && daterange(NEW.valid_from,NEW.valid_to,'[]')) THEN RAISE EXCEPTION 'Žák již má pracoviště v tomto období'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_rotation_validate() FROM public,anon,authenticated;
CREATE TRIGGER practice_rotation_presets_validate BEFORE INSERT OR UPDATE ON public.practice_rotation_presets FOR EACH ROW EXECUTE FUNCTION public.practice_rotation_validate();
CREATE TRIGGER practice_placements_validate BEFORE INSERT OR UPDATE ON public.practice_placements FOR EACH ROW EXECUTE FUNCTION public.practice_rotation_validate();
CREATE TRIGGER practice_rotation_exceptions_validate BEFORE INSERT OR UPDATE ON public.practice_rotation_exceptions FOR EACH ROW EXECUTE FUNCTION public.practice_rotation_validate();
CREATE POLICY rotation_presets_read ON public.practice_rotation_presets FOR SELECT TO authenticated USING(public.practice_rotation_manage(class_id) OR ((student_id IS NULL OR student_id=(select auth.uid())) AND public.practice_rotation_member(class_id)));
CREATE POLICY rotation_presets_insert ON public.practice_rotation_presets FOR INSERT TO authenticated WITH CHECK(public.practice_rotation_manage(class_id) AND created_by=(select auth.uid()));
CREATE POLICY rotation_presets_update ON public.practice_rotation_presets FOR UPDATE TO authenticated USING(public.practice_rotation_manage(class_id)) WITH CHECK(public.practice_rotation_manage(class_id));
CREATE POLICY placements_read ON public.practice_placements FOR SELECT TO authenticated USING(public.practice_rotation_manage(class_id) OR (student_id=(select auth.uid()) AND public.practice_rotation_member(class_id)));
CREATE POLICY placements_insert ON public.practice_placements FOR INSERT TO authenticated WITH CHECK(public.practice_rotation_manage(class_id) AND created_by=(select auth.uid()));
CREATE POLICY placements_update ON public.practice_placements FOR UPDATE TO authenticated USING(public.practice_rotation_manage(class_id)) WITH CHECK(public.practice_rotation_manage(class_id));
CREATE POLICY rotation_exceptions_read ON public.practice_rotation_exceptions FOR SELECT TO authenticated USING(public.practice_rotation_manage(class_id) OR ((student_id IS NULL OR student_id=(select auth.uid())) AND public.practice_rotation_member(class_id)));
CREATE POLICY rotation_exceptions_insert ON public.practice_rotation_exceptions FOR INSERT TO authenticated WITH CHECK(public.practice_rotation_manage(class_id) AND created_by=(select auth.uid()));
CREATE POLICY rotation_exceptions_update ON public.practice_rotation_exceptions FOR UPDATE TO authenticated USING(public.practice_rotation_manage(class_id)) WITH CHECK(public.practice_rotation_manage(class_id));
CREATE POLICY demo_guard_rotation_presets ON public.practice_rotation_presets AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_placements ON public.practice_placements AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_rotation_exceptions ON public.practice_rotation_exceptions AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE FUNCTION public.practice_rotation_roster(p_class uuid) RETURNS TABLE(student_id uuid,display_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p.id,btrim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')) FROM public.class_members m JOIN public.profiles p ON p.id=m.user_id WHERE m.class_id=p_class AND public.practice_rotation_manage(p_class) AND NOT public.is_demo_user(p.id) AND NOT EXISTS(SELECT 1 FROM public.preview_students s WHERE s.student_id=p.id) ORDER BY p.last_name,p.first_name
$$;
REVOKE EXECUTE ON FUNCTION public.practice_rotation_roster(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_rotation_roster(uuid) TO authenticated,service_role;

```

## Rollback F3 – jen návrh, nespouštět
```sql
DROP FUNCTION public.practice_rotation_roster(uuid);
DROP TABLE public.practice_rotation_exceptions;
DROP TABLE public.practice_placements;
DROP TABLE public.practice_rotation_presets;
DROP FUNCTION public.practice_rotation_validate();
DROP FUNCTION public.practice_rotation_member(uuid);
DROP FUNCTION public.practice_rotation_manage(uuid);
```
Destruktivní rollback vyžaduje zvláštní souhlas, nikdy neodstraňovat skutečná data.

## SQL F4 před spuštěním
```sql
CREATE TABLE public.practice_diary_weeks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), school_id uuid NOT NULL REFERENCES public.schools(id), class_id uuid NOT NULL REFERENCES public.classes(id), student_id uuid NOT NULL,
 placement_id uuid NOT NULL REFERENCES public.practice_placements(id), week_start date NOT NULL CHECK(extract(isodow FROM week_start)=1),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','confirmed')), submitted_at timestamptz, confirmed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(student_id,week_start), UNIQUE(id,student_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_diary_weeks TO authenticated;
GRANT ALL ON public.practice_diary_weeks TO service_role;
REVOKE ALL ON public.practice_diary_weeks FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_diary_weeks FROM authenticated;
ALTER TABLE public.practice_diary_weeks ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_diary_weeks_school_idx ON public.practice_diary_weeks(school_id);
CREATE INDEX practice_diary_weeks_class_idx ON public.practice_diary_weeks(class_id,week_start DESC);
CREATE INDEX practice_diary_weeks_placement_idx ON public.practice_diary_weeks(placement_id);
CREATE TABLE public.practice_diary_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), week_id uuid NOT NULL, student_id uuid NOT NULL, work_date date NOT NULL, time_from time NOT NULL, time_to time NOT NULL,
 description text NOT NULL DEFAULT '' CHECK(length(description)<=10000), minor_declared boolean NOT NULL DEFAULT false,
 hours numeric GENERATED ALWAYS AS (round((extract(epoch FROM (time_to-time_from))/3600)::numeric,2)) STORED,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(time_to>time_from),
 FOREIGN KEY(week_id,student_id) REFERENCES public.practice_diary_weeks(id,student_id)
);
GRANT SELECT,INSERT,UPDATE ON public.practice_diary_entries TO authenticated;
GRANT ALL ON public.practice_diary_entries TO service_role;
REVOKE ALL ON public.practice_diary_entries FROM anon;
REVOKE DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_diary_entries FROM authenticated;
ALTER TABLE public.practice_diary_entries ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_diary_entries_week_student_idx ON public.practice_diary_entries(week_id,student_id);
CREATE INDEX practice_diary_entries_student_date_idx ON public.practice_diary_entries(student_id,work_date,time_from);
CREATE FUNCTION public.practice_diary_read_week(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND NOT public.is_demo_user(auth.uid()) AND public.school_module_active(w.school_id,'practice_diary') AND ((w.student_id=auth.uid() AND public.practice_rotation_member(w.class_id)) OR public.practice_rotation_manage(w.class_id)))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_read_week(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_read_week(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_diary_edit_week(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND w.student_id=auth.uid() AND w.status='draft' AND NOT public.is_demo_user(auth.uid()) AND public.practice_rotation_member(w.class_id))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_edit_week(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_edit_week(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_diary_week_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.school_id,NEW.class_id,NEW.student_id,NEW.placement_id,NEW.week_start,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.school_id,OLD.class_id,OLD.student_id,OLD.placement_id,OLD.week_start,OLD.created_at) THEN RAISE EXCEPTION 'Identitu týdne nelze měnit'; END IF;
  IF NEW.student_id=auth.uid() THEN
   IF OLD.status<>'draft' OR NEW.status<>'submitted' OR NEW.confirmed_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.week_id=OLD.id) THEN RAISE EXCEPTION 'Odeslat lze pouze neprázdný rozepsaný týden'; END IF;
   NEW.submitted_at:=now();
  ELSE
   RAISE EXCEPTION 'Potvrzení provozovnou zatím není dostupné';
  END IF;
 ELSE
  IF NEW.status<>'draft' OR NEW.submitted_at IS NOT NULL OR NEW.confirmed_at IS NOT NULL THEN RAISE EXCEPTION 'Nový týden musí být rozepsaný'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.id=NEW.placement_id AND p.school_id=NEW.school_id AND p.class_id=NEW.class_id AND p.student_id=NEW.student_id AND p.ended_at IS NULL AND p.valid_from<=NEW.week_start+6 AND p.valid_to>=NEW.week_start) THEN RAISE EXCEPTION 'Týden nemá platné přiřazení na pracoviště'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_week_validate() FROM public,anon,authenticated;
CREATE TRIGGER practice_diary_week_validate BEFORE INSERT OR UPDATE ON public.practice_diary_weeks FOR EACH ROW EXECUTE FUNCTION public.practice_diary_week_validate();
CREATE FUNCTION public.practice_diary_entry_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.practice_diary_weeks;
BEGIN
 IF TG_OP='UPDATE' AND (NEW.id,NEW.week_id,NEW.student_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.week_id,OLD.student_id,OLD.created_at) THEN RAISE EXCEPTION 'Identitu zápisu nelze měnit'; END IF;
 SELECT * INTO w FROM public.practice_diary_weeks WHERE id=NEW.week_id FOR UPDATE;
 IF w.id IS NULL OR w.student_id<>NEW.student_id OR w.status<>'draft' THEN RAISE EXCEPTION 'Týden je zamčený nebo není dostupný'; END IF;
 IF NEW.work_date<w.week_start OR NEW.work_date>w.week_start+6 THEN RAISE EXCEPTION 'Den nepatří do týdne'; END IF;
 IF NOT public.practice_student_active(NEW.student_id,w.class_id,NEW.work_date) THEN RAISE EXCEPTION 'V tento den není praxe aktivní'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.practice_placements p WHERE p.id=w.placement_id AND p.ended_at IS NULL AND p.valid_from<=NEW.work_date AND p.valid_to>=NEW.work_date) THEN RAISE EXCEPTION 'Pro tento den chybí přiřazení na pracoviště'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=NEW.student_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.practice_diary_entries e WHERE e.student_id=NEW.student_id AND e.work_date=NEW.work_date AND e.id<>NEW.id AND e.time_from<NEW.time_to AND e.time_to>NEW.time_from) THEN RAISE EXCEPTION 'Časy zápisů se překrývají'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_entry_validate() FROM public,anon,authenticated;
CREATE TRIGGER practice_diary_entry_validate BEFORE INSERT OR UPDATE ON public.practice_diary_entries FOR EACH ROW EXECUTE FUNCTION public.practice_diary_entry_validate();
CREATE POLICY diary_weeks_read ON public.practice_diary_weeks FOR SELECT TO authenticated USING(public.practice_diary_read_week(id));
CREATE POLICY diary_weeks_insert ON public.practice_diary_weeks FOR INSERT TO authenticated WITH CHECK(student_id=(select auth.uid()) AND public.practice_rotation_member(class_id));
CREATE POLICY diary_weeks_update ON public.practice_diary_weeks FOR UPDATE TO authenticated USING(public.practice_diary_edit_week(id)) WITH CHECK(student_id=(select auth.uid()) AND public.practice_rotation_member(class_id));
CREATE POLICY diary_entries_read ON public.practice_diary_entries FOR SELECT TO authenticated USING(public.practice_diary_read_week(week_id));
CREATE POLICY diary_entries_insert ON public.practice_diary_entries FOR INSERT TO authenticated WITH CHECK(student_id=(select auth.uid()) AND public.practice_diary_edit_week(week_id));
CREATE POLICY diary_entries_update ON public.practice_diary_entries FOR UPDATE TO authenticated USING(student_id=(select auth.uid()) AND public.practice_diary_edit_week(week_id)) WITH CHECK(student_id=(select auth.uid()) AND public.practice_diary_edit_week(week_id));
CREATE POLICY demo_guard_diary_weeks ON public.practice_diary_weeks AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE POLICY demo_guard_diary_entries ON public.practice_diary_entries AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE FUNCTION public.my_practice_diary_classes() RETURNS TABLE(class_id uuid,school_id uuid,class_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT DISTINCT c.id,c.school_id,c.name FROM public.classes c JOIN public.class_members m ON m.class_id=c.id WHERE m.user_id=auth.uid() AND NOT public.is_demo_user(auth.uid()) AND public.practice_student_active(auth.uid(),c.id,(now() AT TIME ZONE 'Europe/Prague')::date) ORDER BY c.name
$$;
REVOKE EXECUTE ON FUNCTION public.my_practice_diary_classes() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_diary_classes() TO authenticated,service_role;
CREATE FUNCTION public.practice_diary_attendance(p_class uuid,p_from date,p_to date) RETURNS TABLE(student_id uuid,work_date date,time_from time,time_to time,hours numeric,status text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.student_id,e.work_date,e.time_from,e.time_to,e.hours,w.status FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id JOIN public.classes c ON c.id=w.class_id WHERE w.class_id=p_class AND p_from<=p_to AND p_to-p_from<=366 AND e.work_date BETWEEN p_from AND p_to AND NOT public.is_demo_user(auth.uid()) AND public.school_module_active(c.school_id,'practice_diary') AND public.practice_can_view_attendance(p_class,auth.uid()) ORDER BY e.work_date,e.time_from
$$;
REVOKE EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_diary_attendance(uuid,date,date) TO authenticated,service_role;

```

## Omezení F4 a soukromých příloh
Soukromé úložiště vyžaduje nové politiky na existující storage.objects. Zadání změny RLS existujících tabulek zakazuje: bucket/politiky ani upload se nevytvoří, čeká na Tynu. Nevytvářet veřejné nebo klientsky maskované náhradní úložiště.
Server ověřuje aktivní F1 praxi, platné pracoviště, týden a překryvy; F3 kalendář je náhled, bez serverové školní autority nelze garantovat zákaz zápisu ve volnu. Tato kontrola čeká na zdroj školních dnů a shodný serverový generátor. Nezletilost je žákem deklarovaná, upozornění při součtu >8 hodin/den, ne tvrdé omezení. Týden může mít jen jedno pracoviště (změna během týdne čeká na rozšíření modelu). Odeslaný týden nelze změnit; potvrzení zablokované do F2b.

## Rollback F4 – jen návrh, nespouštět
```sql
DROP FUNCTION public.practice_diary_attendance(uuid,date,date);
DROP FUNCTION public.my_practice_diary_classes();
DROP TABLE public.practice_diary_entries;
DROP TABLE public.practice_diary_weeks;
DROP FUNCTION public.practice_diary_entry_validate();
DROP FUNCTION public.practice_diary_week_validate();
DROP FUNCTION public.practice_diary_edit_week(uuid);
DROP FUNCTION public.practice_diary_read_week(uuid);
```

## Drobná oprava F4 po transakčním testu
INSERT týdne s RETURNING selhal na čtecí kontrole: STABLE SQL helper nevidí nově vložený týden ve snapshotu stejného příkazu. Změnit jen volatilitu practice_diary_read_week na VOLATILE; podmínky přístupu, RLS a GRANTy beze změny. Test vložení/read-back/odeslání zopakovat.
```sql
ALTER FUNCTION public.practice_diary_read_week(uuid) VOLATILE;
```
Rollback této drobné opravy (jen návrh):
```sql
ALTER FUNCTION public.practice_diary_read_week(uuid) STABLE;
```

### Výsledek opravy viditelnosti
Volatilita nepomohla: čtecí politika je vyhodnocena před vložením řádku. Samotný INSERT s klientským UUID a následné samostatné SELECT/odeslání prošly. Podmínky RLS se nemění; klient vytváří UUID a čte týden odděleně. Volatilitu vrátit na původní STABLE:
```sql
ALTER FUNCTION public.practice_diary_read_week(uuid) STABLE;
```
Rollback tohoto návratu by nastavil VOLATILE, ale neřeší příčinu a není potřebný. Úplný rollback F4 výše odstraňuje funkci.
