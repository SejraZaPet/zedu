# Obor každého žáka ve třídě (hromadné přiřazení) – plán ke schválení

Nic se nespouští ani nenasazuje, `AGENTS.md` zůstává beze změny. SQL níže je jen text ke schválení.

## Výchozí stav (ověřeno dotazem)
- Třída má obory v `class_practice_fields` (class_id, school_id, field_key). Žák zatím obor nemá.
- Vedoucí OV dostává práva k celé třídě přes `is_practice_lead_for_class` (stačí, aby třída měla jeho obor). Tuto funkci volá `practice_can_manage_class`, a ta se používá v `practice_review_read` / `practice_review_write`, ve frontě hodnocení, v přehledech, turnusech a přiřazeních.
- Pojistka `practice_class_field_link_guard` blokuje odebrání oboru, pokud na něj navazují data.
- `student_practice_overrides` (režim žáka) nese jen režim a období, ne obor.

## 1. Datový model
Nová tabulka `student_practice_fields`:
- Sloupce: student_id, class_id, school_id, field_key, assigned_by, assigned_at.
- PK (class_id, student_id): žák má v rámci třídy právě jeden obor.
- Složený FK (class_id, field_key) → class_practice_fields s ON DELETE RESTRICT. Obor, který má přiřazené žáky, tak nejde odebrat.
- Bez sloupce období. Obor platí pro žáka v dané třídě. Při postupu do dalšího ročníku se mění třída, takže historii drží třída. Změny oboru zapíše nová tabulka `student_practice_field_history` (kdo, kdy, z čeho na co).

Třída s jedním oborem:
- V databázi se nic nezakládá automaticky. Pokud žák nemá řádek a třída má právě jeden obor, je tento obor jeho „efektivní obor“.
- Počítá to nová funkce `practice_student_field(class, student)`. Díky tomu nevznikají řádky navíc a nehrozí nic, co by se muselo mazat.
- Když třída přejde na více oborů, žáci bez řádku jsou „nepřiřazení“ a UI je zvýrazní.

Ostatní nové funkce:
- `practice_is_lead_for_student(class, student, user)`: vedoucí OV, jehož obor odpovídá efektivnímu oboru žáka.
- `practice_assign_student_fields(class, students[], field)`: atomické hromadné přiřazení. Kontroluje oprávnění, členství žáků ve třídě, že obor patří ke třídě, zámek třídy a demo účty. Zapisuje historii a vrátí počet přiřazených.

## Dopad na existující objekty (vyžaduje samostatné schválení)
Aby Vedoucí OV viděl jen žáky svých oborů, musí se změnit tyto existující funkce:
- `practice_review_read`, `practice_review_write`: pro vedoucího OV kontrola po žákovi místo po třídě.
- `my_practice_review_queue`: filtr podle efektivního oboru žáka.
- `practice_diary_read_week`, `practice_diary_attendance`, `practice_attachment_read`: čtení týdnů a příloh po žákovi.
- `practice_rotation_roster`, `practice_rotation_manage`: seznam žáků pro turnusy a přiřazení na pracoviště.
- `practice_class_field_link_guard`: navíc blokuje odebrání oboru s přiřazenými žáky. Pojistku zajistí už FK, tady jde jen o srozumitelnou hlášku.
- Pravidlo pro přiřazení na pracoviště (`practice_rotation_validate`): obor pracoviště musí odpovídat oboru žáka.

Beze změny zůstanou:
- `student_practice_overrides`
- tabulky týdnů a hodnocení
- RLS a GRANT ne-deníkových tabulek
- anon práva
- `demo_guard_*` existujících tabulek

`practice_can_manage_class` zůstane pro vedení a admina. Pro vedoucího OV se rozdělí na „spravuje třídu“ (období, turnusy) a „vidí žáka“.

Bez schválení změn existujících funkcí lze udělat jen etapu A: přiřazení a zobrazení oboru. Vedoucí OV by pak dál viděl celou třídu.

## 2. Práva (RLS na nové tabulce)
- Čtení:
  - admin, vedení školy a třídní celé své třídy;
  - Vedoucí OV jen řádky svého oboru;
  - žák jen svůj řádek.
- Zápis: jen přes funkci `practice_assign_student_fields`, přímý INSERT/UPDATE/DELETE pro authenticated se nepovolí.
- Kdo smí přiřazovat: admin školy, vedení a třídní své třídy. Vedoucí OV smí přiřadit jen do svého oboru a jen žáky, kteří zatím obor nemají nebo jsou v jeho oboru.
- Demo: RESTRICTIVE `demo_guard_student_practice_fields` (`NOT is_demo_user`) a stejná kontrola v RPC. Demo deník nevidí.
- anon nemá žádná práva. service_role má ALL.

Otázka pro Tynu: smí třídní přiřazovat obory, nebo jen vedení a admin školy? Plán počítá s „ano, jen ve své třídě“.

## 3. UI (Obory a třídní → detail třídy)
- Sekce „Obory žáků“ se tabulkou žáků: jméno, efektivní obor, odznak „Bez oboru“.
- Zaškrtávací políčko u řádku a „Vybrat vše“ s mezistavem. Výběr se po obnovení dat nemaže.
- Výběr oboru (jen obory třídy) a tlačítko „Přiřadit vybraným (N)“ s potvrzením při přepsání existujícího oboru.
- Filtr Vše / Nepřiřazení / podle oboru a vyhledávání jménem.
- U třídy s jedním oborem jen informace „Všichni žáci patří do oboru X“ bez povinné práce.
- Při zaškrtnutí druhého oboru třídy varování: „Žáci zatím zůstávají v oboru X. Po uložení jim určete obor v sekci Obory žáků.“ Dokud nikdo nic nepřiřadí, platí původní obor (přiřazení se uloží explicitně pro všechny).
- Na úvodu deníku a ve frontě se zobrazí počet nepřiřazených žáků.
- Mobil 390 px: karty místo tabulky, lišta akcí přichycená dole.

## 4. Dopad na role a výstupy
- Vedoucí OV ve frontě hodnocení, přehledech, docházce a PDF vidí jen žáky svých oborů. Nepřiřazené žáky vícooborové třídy vidí vedení a admin.
- Hodnocení může zapsat jen vedoucí OV oboru žáka (nebo vedení).
- Přehledy a PDF dostanou sloupec a filtr „Obor“. Souhrny podle oboru se počítají z efektivního oboru.
- Třídní: dál jen docházka, nově vidí obor žáka, nikdy hodnocení.
- Žák vidí svůj obor v deníku.

## 5. Testy
- Unit: efektivní obor (1 obor, více oborů, nepřiřazený), logika výběru a „vybrat vše“, filtry, varování.
- Transakční SQL s ROLLBACK a přepnutím identity:
  - vedoucí OV A nevidí žáka oboru B;
  - třídní přiřazuje jen ve své třídě;
  - obor mimo třídu je odmítnut;
  - žák mimo třídu je odmítnut;
  - odebrání oboru s žáky je blokováno;
  - demo a anon nic;
  - fronta hodnocení a čtení týdne po žákovi.
- Browser 1280 a 390 px se simulovanými zápisy.
- Celá sada (srovnání s 13 známými selháními) a build. Bez trvalých dat, Tyniny řádky zůstanou netknuté.

## Odhad kreditů
- Etapa A (tabulka, RPC, RLS, UI, testy): přibližně 15–25 kreditů.
- Etapa B (úprava existujících funkcí pro omezení vedoucího OV, přehledy, PDF, regresní testy): přibližně 20–35 kreditů.

## Technické detaily – SQL ke schválení (nespouštět)
```sql
CREATE TABLE public.student_practice_fields(
  class_id uuid NOT NULL, student_id uuid NOT NULL, school_id uuid NOT NULL,
  field_key text NOT NULL, assigned_by uuid NOT NULL, assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(class_id, student_id),
  FOREIGN KEY(class_id, field_key) REFERENCES public.class_practice_fields(class_id, field_key) ON DELETE RESTRICT);
CREATE INDEX ON public.student_practice_fields(class_id, field_key);
CREATE TABLE public.student_practice_field_history(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), class_id uuid NOT NULL, student_id uuid NOT NULL,
  school_id uuid NOT NULL, old_field text, new_field text NOT NULL, changed_by uuid NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX ON public.student_practice_field_history(class_id, student_id, changed_at DESC);
GRANT SELECT ON public.student_practice_fields, public.student_practice_field_history TO authenticated;
GRANT ALL ON public.student_practice_fields, public.student_practice_field_history TO service_role;
ALTER TABLE public.student_practice_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_practice_field_history ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.practice_student_field(p_class uuid, p_student uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE(
    (SELECT field_key FROM student_practice_fields WHERE class_id=p_class AND student_id=p_student),
    (SELECT min(field_key) FROM class_practice_fields WHERE class_id=p_class
      HAVING count(*)=1)) $$;

CREATE FUNCTION public.practice_is_lead_for_student(p_class uuid, p_student uuid, p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS(SELECT 1 FROM classes c JOIN school_staff_roles r ON r.school_id=c.school_id
    WHERE c.id=p_class AND r.user_id=p_user AND r.role_kind='practice_lead'
      AND r.field_key=public.practice_student_field(p_class,p_student)
      AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date)) $$;

CREATE POLICY spf_read ON public.student_practice_fields FOR SELECT TO authenticated USING (
  student_id=(select auth.uid())
  OR public.practice_can_view_attendance(class_id,(select auth.uid()))
  OR (SELECT bool_or(true) FROM school_staff_roles r WHERE r.user_id=(select auth.uid())
      AND r.role_kind='practice_lead' AND r.school_id=student_practice_fields.school_id
      AND r.field_key=student_practice_fields.field_key
      AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date))
  OR EXISTS(SELECT 1 FROM classes c WHERE c.id=class_id AND public.is_school_leadership(c.school_id,(select auth.uid()))));
CREATE POLICY demo_guard_spf ON public.student_practice_fields AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid())));
-- obdobné spfh_read + demo_guard na historii

CREATE FUNCTION public.practice_assign_student_fields(p_class uuid, p_students uuid[], p_field text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_school uuid; v_uid uuid := auth.uid(); v_n int;
BEGIN
  IF v_uid IS NULL OR public.is_demo_user(v_uid) THEN RAISE EXCEPTION 'Nepovoleno'; END IF;
  IF cardinality(p_students) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Vyberte 1–500 žáků'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('practice-class-fields:'||p_class::text,0));
  SELECT school_id INTO v_school FROM class_practice_fields WHERE class_id=p_class AND field_key=p_field;
  IF v_school IS NULL THEN RAISE EXCEPTION 'Obor nepatří ke třídě'; END IF;
  IF NOT (public.practice_can_view_attendance(p_class,v_uid) -- třídní / vedení / admin
          OR EXISTS(SELECT 1 FROM school_staff_roles r WHERE r.user_id=v_uid AND r.role_kind='practice_lead'
                    AND r.school_id=v_school AND r.field_key=p_field
                    AND r.valid_from<=current_date AND (r.valid_to IS NULL OR r.valid_to>=current_date))) THEN
    RAISE EXCEPTION 'Nemáte oprávnění'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(p_students) s WHERE NOT EXISTS(
     SELECT 1 FROM class_members m WHERE m.class_id=p_class AND m.user_id=s)) THEN
    RAISE EXCEPTION 'Někteří žáci nejsou ve třídě'; END IF;
  -- vedoucí OV nesmí přepsat žáka jiného oboru (kontrola přes practice_student_field)
  INSERT INTO student_practice_field_history(class_id,student_id,school_id,old_field,new_field,changed_by)
    SELECT p_class,s,v_school,public.practice_student_field(p_class,s),p_field,v_uid FROM unnest(p_students) s;
  INSERT INTO student_practice_fields(class_id,student_id,school_id,field_key,assigned_by)
    SELECT p_class,s,v_school,p_field,v_uid FROM unnest(p_students) s
  ON CONFLICT(class_id,student_id) DO UPDATE SET field_key=EXCLUDED.field_key,assigned_by=v_uid,assigned_at=now();
  GET DIAGNOSTICS v_n=ROW_COUNT; RETURN v_n;
END $$;
REVOKE EXECUTE ON FUNCTION public.practice_assign_student_fields(uuid,uuid[],text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.practice_assign_student_fields(uuid,uuid[],text) TO authenticated;
```
Rollback: `DROP FUNCTION` tří nových funkcí, `DROP TABLE student_practice_field_history, student_practice_fields`. Existující data se tím nezmění.
Při realizaci se přesná podoba `practice_can_view_attendance` ověří ještě před zápisem SQL.
