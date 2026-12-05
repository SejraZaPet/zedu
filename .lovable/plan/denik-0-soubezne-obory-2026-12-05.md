# Bod 0 – souběžné odebrání oboru

Pouze nová triggerová funkce a triggery na nových tabulkách deníku. Transakční zámek třídy spojuje odebrání oboru se zápisy navázaných dat. Žádná změna RLS/GRANT tabulek, starých funkcí nebo skutečných řádků. UI zůstává beze změny.

## SQL před aplikací
```sql
CREATE FUNCTION public.practice_class_field_link_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_class uuid; v_fields text[];
BEGIN
 v_class := CASE WHEN TG_OP='DELETE' THEN OLD.class_id ELSE NEW.class_id END;
 PERFORM pg_advisory_xact_lock(hashtextextended('practice-class-fields:'||v_class::text,0));
 IF TG_TABLE_NAME='class_practice_fields' AND TG_OP='DELETE' THEN
  IF EXISTS(SELECT 1 FROM public.practice_placements p JOIN public.practice_workplaces w ON w.id=p.workplace_id WHERE p.class_id=v_class AND OLD.field_key=ANY(w.field_keys)) THEN
   RAISE EXCEPTION 'K oboru existují přiřazení žáků na pracoviště tohoto oboru';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.class_practice_fields f WHERE f.class_id=v_class AND f.field_key<>OLD.field_key)
    AND (EXISTS(SELECT 1 FROM public.class_practice_periods WHERE class_id=v_class)
     OR EXISTS(SELECT 1 FROM public.student_practice_overrides WHERE class_id=v_class)
     OR EXISTS(SELECT 1 FROM public.practice_rotation_presets WHERE class_id=v_class)
     OR EXISTS(SELECT 1 FROM public.practice_rotation_exceptions WHERE class_id=v_class)
     OR EXISTS(SELECT 1 FROM public.practice_placements WHERE class_id=v_class)
     OR EXISTS(SELECT 1 FROM public.practice_diary_weeks WHERE class_id=v_class)) THEN
   RAISE EXCEPTION 'Třída má navázaná data, proto musí mít aspoň jeden obor';
  END IF;
  RETURN OLD;
 END IF;
 SELECT array_agg(f.field_key) INTO v_fields FROM public.class_practice_fields f WHERE f.class_id=v_class;
 IF v_fields IS NULL THEN RAISE EXCEPTION 'Třída nemá zvolený obor praxe'; END IF;
 IF TG_TABLE_NAME='practice_placements' THEN
  IF NOT EXISTS(SELECT 1 FROM public.practice_workplaces w WHERE w.id=NEW.workplace_id AND w.field_keys && v_fields) THEN
   RAISE EXCEPTION 'Pracoviště nesdílí žádný obor třídy';
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.practice_class_field_link_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER practice_class_field_delete_guard BEFORE DELETE ON public.class_practice_fields FOR EACH ROW EXECUTE FUNCTION public.practice_class_field_link_guard();
CREATE TRIGGER a_practice_class_link_guard BEFORE INSERT OR UPDATE ON public.practice_placements FOR EACH ROW EXECUTE FUNCTION public.practice_class_field_link_guard();
CREATE TRIGGER a_practice_class_link_guard BEFORE INSERT OR UPDATE ON public.class_practice_periods FOR EACH ROW EXECUTE FUNCTION public.practice_class_field_link_guard();
CREATE TRIGGER a_practice_class_link_guard BEFORE INSERT OR UPDATE ON public.student_practice_overrides FOR EACH ROW EXECUTE FUNCTION public.practice_class_field_link_guard();
CREATE TRIGGER a_practice_class_link_guard BEFORE INSERT OR UPDATE ON public.practice_rotation_presets FOR EACH ROW EXECUTE FUNCTION public.practice_class_field_link_guard();
CREATE TRIGGER a_practice_class_link_guard BEFORE INSERT OR UPDATE ON public.practice_rotation_exceptions FOR EACH ROW EXECUTE FUNCTION public.practice_class_field_link_guard();
CREATE TRIGGER a_practice_class_link_guard BEFORE INSERT OR UPDATE ON public.practice_diary_weeks FOR EACH ROW EXECUTE FUNCTION public.practice_class_field_link_guard();
```

## Rollback – pouze návrh, nespouštět
```sql
DROP TRIGGER practice_class_field_delete_guard ON public.class_practice_fields;
DROP TRIGGER a_practice_class_link_guard ON public.practice_placements;
DROP TRIGGER a_practice_class_link_guard ON public.class_practice_periods;
DROP TRIGGER a_practice_class_link_guard ON public.student_practice_overrides;
DROP TRIGGER a_practice_class_link_guard ON public.practice_rotation_presets;
DROP TRIGGER a_practice_class_link_guard ON public.practice_rotation_exceptions;
DROP TRIGGER a_practice_class_link_guard ON public.practice_diary_weeks;
DROP FUNCTION public.practice_class_field_link_guard();
```

## Ověření
ROLLBACK test: navázaný obor nelze odebrat, nepoužitý lze; poslední obor s obdobím nelze odebrat. Struktura všech sedmi triggerů a společný zámek; reálný dvourelacový závod označit odděleně. Browser 1280/390 pouze simulované zápisy, včetně odmítnutého odebrání.

## Výsledek bodu 0
- Browser 1280/390: dva obory, uložení/read-back, potvrzené odebrání a vysvětlené odmítnutí navázaného oboru; žádné přetečení/pageerror, pouze simulované zápisy.
- Migrace 0117 aplikována, ověřeno 7 nových triggerů. Transakční test dosáhl TEST_OK_ROLLBACK. Počty: obory 1, přiřazení rolí 22, placements 0, beze změny. Dvourelacový souběh zatím neověřen.
- První celá sada narazila na chybějící volitelný canvas.node; izolovaný testovací preload mimo projekt umožnil běh: 2182 prošlo / 14 selhalo. Třináct je shodných s předchozím auditem; čtrnáctý deníkový test hledal starý název dlaždice. Opraven test, aby ověřoval odkaz/oprávnění nezávisle na názvu; celá sada opakována.
- Automatické sestavení OK. AGENTS.md, skutečná data, e-maily a nasazení beze změny.

Opakovaná celá sada po opravě testu: **2183 prošlo / stejných 13 předexistujících selhání**, 363 souborů prošlo / 5 selhalo (celkem 368). Žádné nové deníkové selhání.
