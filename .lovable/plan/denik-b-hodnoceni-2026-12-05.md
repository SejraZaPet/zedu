# B – Školní hodnocení pracoviště

Povoleno: nová append-only tabulka hodnocení, povinné slovní hodnocení a známka 1–5 (standardní navržená škála), autor zápisu za pracoviště, opravy s poznámkou a historií. Vedoucí OV oprávněné třídy/vedení správy; žák čte své, třídní/rodič/demo/anon nic. Dva správci neopravují souběžně stejnou revizi; zámek týdne a unikátní předchůdce. Už uložené řádky se nemění. Žádné fotografie dokud není bezpečný A.

Interní fronta/upozornění na odeslání starší sedmi dnů (bez e-mailu a bez zápisu do stávajících notifications). Bez cron/e-mailů. Efektivní stav hodnoceno plyne z nového hodnocení; původní týden zůstává submitted. Návrat k doplnění není implementován: vyžaduje změnit stávající week/entry validátory a odesílání, aby znovu dovolily editaci. Dle rozsahu pouze NOVÉ objekty se zde zastavuje tato část, nikoli hodnocení.

## SQL před aplikací
```sql
CREATE TABLE public.practice_week_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 week_id uuid NOT NULL REFERENCES public.practice_diary_weeks(id),
 previous_id uuid UNIQUE REFERENCES public.practice_week_reviews(id),
 grade smallint NOT NULL CHECK(grade BETWEEN 1 AND 5),
 evaluation text NOT NULL CHECK(length(trim(evaluation)) BETWEEN 1 AND 10000),
 correction_note text NOT NULL DEFAULT '' CHECK(length(correction_note)<=2000),
 recorded_by uuid NOT NULL,
 recorded_for text NOT NULL DEFAULT 'workplace' CHECK(recorded_for='workplace'),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT ON public.practice_week_reviews TO authenticated;
GRANT ALL ON public.practice_week_reviews TO service_role;
REVOKE ALL ON public.practice_week_reviews FROM anon;
REVOKE UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.practice_week_reviews FROM authenticated;
ALTER TABLE public.practice_week_reviews ENABLE ROW LEVEL SECURITY;
CREATE INDEX practice_week_reviews_week_created_idx ON public.practice_week_reviews(week_id,created_at DESC);
CREATE INDEX practice_week_reviews_actor_idx ON public.practice_week_reviews(recorded_by);
CREATE FUNCTION public.practice_review_read(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(
 SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND
 ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())) OR public.practice_can_manage_class(w.class_id,auth.uid())))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_review_read(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_review_read(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_review_write(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND EXISTS(
 SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND w.status='submitted' AND public.practice_rotation_manage(w.class_id))
$$;
REVOKE EXECUTE ON FUNCTION public.practice_review_write(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.practice_review_write(uuid) TO authenticated,service_role;
CREATE FUNCTION public.practice_week_review_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE last_id uuid;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Hodnocení nelze přepisovat ani mazat; zapište opravu s poznámkou';END IF;
 IF NEW.recorded_by IS DISTINCT FROM auth.uid() OR NOT public.practice_review_write(NEW.week_id) THEN RAISE EXCEPTION 'Hodnocení smí zapsat pouze správce aktivní praxe za pracoviště';END IF;
 PERFORM 1 FROM public.practice_diary_weeks WHERE id=NEW.week_id FOR UPDATE;
 SELECT r.id INTO last_id FROM public.practice_week_reviews r WHERE r.week_id=NEW.week_id AND NOT EXISTS(SELECT 1 FROM public.practice_week_reviews next WHERE next.previous_id=r.id) LIMIT 1;
 IF NEW.previous_id IS DISTINCT FROM last_id THEN RAISE EXCEPTION 'Hodnocení se mezitím změnilo. Obnovte přehled';END IF;
 IF last_id IS NOT NULL AND length(trim(NEW.correction_note))=0 THEN RAISE EXCEPTION 'Oprava závazné známky vyžaduje poznámku';END IF;
 IF last_id IS NULL AND length(trim(NEW.correction_note))>0 THEN RAISE EXCEPTION 'První hodnocení nemá poznámku opravy';END IF;
 NEW.created_at:=now();RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_week_review_validate() FROM public,anon,authenticated;
CREATE TRIGGER practice_week_review_validate BEFORE INSERT OR UPDATE OR DELETE ON public.practice_week_reviews FOR EACH ROW EXECUTE FUNCTION public.practice_week_review_validate();
CREATE POLICY practice_reviews_read ON public.practice_week_reviews FOR SELECT TO authenticated USING(public.practice_review_read(week_id));
CREATE POLICY practice_reviews_insert ON public.practice_week_reviews FOR INSERT TO authenticated WITH CHECK(recorded_by=(select auth.uid()) AND public.practice_review_write(week_id));
CREATE POLICY demo_guard_practice_reviews ON public.practice_week_reviews AS RESTRICTIVE FOR ALL TO authenticated USING(NOT (select public.is_demo_user((select auth.uid())))) WITH CHECK(NOT (select public.is_demo_user((select auth.uid()))));
CREATE FUNCTION public.my_practice_review_queue(p_from date,p_to date) RETURNS TABLE(week_id uuid,class_id uuid,school_id uuid,student_id uuid,week_start date,submitted_at timestamptz,reviewed boolean,overdue boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF p_from IS NULL OR p_to IS NULL OR p_from>p_to OR p_to-p_from>366 THEN RAISE EXCEPTION 'Vyberte rozsah nejvýše 366 dnů';END IF;
 RETURN QUERY SELECT w.id,w.class_id,w.school_id,w.student_id,w.week_start,w.submitted_at,
 EXISTS(SELECT 1 FROM public.practice_week_reviews r WHERE r.week_id=w.id),
 w.submitted_at<now()-interval '7 days' AND NOT EXISTS(SELECT 1 FROM public.practice_week_reviews r WHERE r.week_id=w.id)
 FROM public.practice_diary_weeks w WHERE w.week_start BETWEEN p_from AND p_to AND w.status='submitted' AND auth.uid() IS NOT NULL AND NOT public.is_demo_user(auth.uid()) AND
 ((w.student_id=auth.uid() AND EXISTS(SELECT 1 FROM public.class_members m WHERE m.class_id=w.class_id AND m.user_id=auth.uid())) OR public.practice_can_manage_class(w.class_id,auth.uid())) ORDER BY w.week_start,w.id;
END $$;
REVOKE EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_practice_review_queue(date,date) TO authenticated,service_role;
```

## Rollback (pouze návrh, nikdy nezničit skutečná hodnocení)
Nejdřív ověřit prázdnost a odpojit nové UI. Poté DROP FUNCTION public.my_practice_review_queue(date,date); DROP TABLE public.practice_week_reviews; DROP FUNCTION public.practice_week_review_validate(); DROP FUNCTION public.practice_review_write(uuid); DROP FUNCTION public.practice_review_read(uuid); Bez CASCADE a bez změn starých objektů. Nespouštěno.

## Ověření
Transakční fixture s ROLLBACK: správce dvě revize, známka 1–5 a text povinné, oprava jen s poznámkou, zákaz přepisu/DELETE, žák vlastní čtení bez zápisu, třídní/cizí škola/demo žádné hodnocení, aktivní modul a odeslaný týden. Browser desktop/mobil jen simulované zápisy. Žádné skutečné údaje se při testu nemění.

## Výsledek 5. 12. 20:06
Migrace 0116 aplikována. 73 cílených testů prošlo, lint dotčených souborů bez chyb, automatické sestavení OK. Transakční test skončil očekávaným TEST_OK_ROLLBACK: správce dvě revize/read-back, důvod opravy a stale předchůdce, UPDATE/DELETE zakázáno, žák vlastní čtení bez zápisu, třídní a anon nic. První běh správně odmítl žáka triggerovou chybou, test očekával jen RLS chybu; opraven test, nikoli SQL. Počty reviews/weeks/entries 0, fields 1, roles 22, modules 1 shodné s výchozími. Browser 1280/390 s simulovaným zápisem a read-back prošel, známka/důvod/historie, bez overflow/pageerror. Neověřené skutečné UI zápisy, všechny identity jiné školy/dema, úplná a11y. Zapisovatel je uložen UUID; UI ukazuje školní zápis a čas, jméno zapisovatele není dočtené.
