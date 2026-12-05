# Audit Digitálního deníku – 5. 12. 2026

Bez nasazení, účtů, e-mailů, změn existujících dat nebo AGENTS.md. Testovací data výhradně v transakcích s ROLLBACK; skutečná ID pouze reference. Původní stav: 14 tabulek prázdných, school_staff_roles má 1 řádek.

## Schválená migrace
```sql
REVOKE EXECUTE ON FUNCTION public.class_practice_fields_validate() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.school_staff_roles_validate() FROM public, anon, authenticated;
```

Rollback pouze jako návrh, NESPouštět (vrací původní širší oprávnění):
```sql
GRANT EXECUTE ON FUNCTION public.class_practice_fields_validate() TO public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.school_staff_roles_validate() TO public, anon, authenticated;
```

## Ověření
Celá testovací sada a lint, automatické sestavení platformy, transakční testy s identitami a návratem všech nových dat, přihlášený prohlížeč bez trvalých zápisů, databázový advisor a security scan. Neověřené skutečné zapisovací průchody nesmí být označeny jako ověřené.

## Reprodukované chyby a povolené opravy nových funkcí
- Žák mohl 5. 12. 2026 zapsat sobotu při předvolbě pouze pondělí (transakční test skutečné authenticated identity selhal přesně tímto průchodem).
- Čtení týdne a docházky bylo podmíněno aktivním modulem, takže při vypršení se historie skryla. Oprava pouze funkcí vytvořených deníkem, ne RLS: historické čtení zůstává vlastnímu členovi třídy a autorizovanému vedení/vedoucímu; třídní má jen docházkové RPC. Zápis stále vyžaduje aktivní modul.
- Serverová kontrola turnusu bude soukromý triggerový helper: třída/žák, rozsah, dny, ISO parita/blok, include/exclude, české svátky včetně Velikonoc. Ruční školní volna bez schváleného zdroje stále neověřena.
- Sekundy času klient původně zahazoval (neviditelný půlminutový překryv); klient nyní počítá sekundy a ověřuje jejich rozsah.
- CSV náhled nově odmítá buňky začínající =,+,-,@, nepouští je do potvrzení importu.

Rollback opravy turnusů/historického čtení pouze jako návrh: obnovit přesné definice practice_diary_entry_validate, practice_diary_read_week a practice_diary_attendance z migrace 0109 (zůstává v repozitáři beze změn), pak `DROP FUNCTION public.practice_diary_day_planned(uuid,uuid,date);`. Zápisové ani čtecí politiky se nemění. Rollback vrací výše uvedené chyby, proto jej nespouštět.
## Úplný rollback 0113 – pouze text, nespouštět
```sql
CREATE OR REPLACE FUNCTION public.practice_diary_entry_validate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
CREATE OR REPLACE FUNCTION public.practice_diary_read_week(p_week uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.practice_diary_weeks w WHERE w.id=p_week AND NOT public.is_demo_user(auth.uid()) AND public.school_module_active(w.school_id,'practice_diary') AND ((w.student_id=auth.uid() AND public.practice_rotation_member(w.class_id)) OR public.practice_rotation_manage(w.class_id)))
$$;
CREATE OR REPLACE FUNCTION public.practice_diary_attendance(p_class uuid,p_from date,p_to date) RETURNS TABLE(student_id uuid,work_date date,time_from time,time_to time,hours numeric,status text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT e.student_id,e.work_date,e.time_from,e.time_to,e.hours,w.status FROM public.practice_diary_entries e JOIN public.practice_diary_weeks w ON w.id=e.week_id JOIN public.classes c ON c.id=w.class_id WHERE w.class_id=p_class AND p_from<=p_to AND p_to-p_from<=366 AND e.work_date BETWEEN p_from AND p_to AND NOT public.is_demo_user(auth.uid()) AND public.school_module_active(c.school_id,'practice_diary') AND public.practice_can_view_attendance(p_class,auth.uid()) ORDER BY e.work_date,e.time_from
$$;
DROP FUNCTION public.practice_diary_day_planned(uuid,uuid,date);
```
