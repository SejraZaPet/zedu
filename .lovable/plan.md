# Návrh SQL migrace: školní dny volna (ke schválení Tynou, NESPUŠTĚNO)

Ověřeno čtením: `public.is_admin()` (systémový admin přes `user_roles`), `public.is_school_admin_of(school_id, user_id)`, `public.is_demo_user(uuid)`, `public.demo_can_see_class/group(uuid)`; `classes.school_id`, `subject_groups` nemá `school_id` (škola přes `subjects.school_id`), `class_schedule_slots` má `class_id` nebo `group_id`; učitel = `class_teachers`, autor skupiny `subject_groups.created_by` nebo autor hodiny `class_schedule_slots.created_by`; žák = `class_members` / `subject_group_members`; rodič = `parent_student_links`. Funkce `has_role` v databázi neexistuje, proto se používají výše uvedené.

## 1) Migrace

```sql
-- school_day_overrides: dny volna, distanční výuka, třída mimo školu
CREATE TABLE public.school_day_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('holiday','director_day','public_holiday','distance','other_off','class_away')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  note text CHECK (note IS NULL OR length(note) <= 2000),
  date_from date NOT NULL,
  date_to date NOT NULL,
  time_from time,
  time_to time,
  scope text NOT NULL DEFAULT 'school' CHECK (scope IN ('school','classes')),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','cz_preset')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sdo_date_range CHECK (date_to >= date_from),
  CONSTRAINT sdo_time_pair CHECK ((time_from IS NULL) = (time_to IS NULL) AND (time_from IS NULL OR time_to > time_from)),
  CONSTRAINT sdo_time_kinds CHECK (time_from IS NULL OR kind IN ('distance','class_away')),
  CONSTRAINT sdo_class_away_scope CHECK (kind <> 'class_away' OR scope = 'classes')
);
CREATE INDEX school_day_overrides_school_dates_idx ON public.school_day_overrides (school_id, date_from, date_to);
CREATE INDEX school_day_overrides_created_by_idx ON public.school_day_overrides (created_by);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_day_overrides TO authenticated;
GRANT ALL ON public.school_day_overrides TO service_role;
ALTER TABLE public.school_day_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY sdo_select ON public.school_day_overrides FOR SELECT TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())));
CREATE POLICY sdo_insert ON public.school_day_overrides FOR INSERT TO authenticated
  WITH CHECK (((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
              AND created_by = (select auth.uid()));
CREATE POLICY sdo_update ON public.school_day_overrides FOR UPDATE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
  WITH CHECK ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())));
CREATE POLICY sdo_delete ON public.school_day_overrides FOR DELETE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())));
CREATE POLICY demo_guard_school_day_overrides ON public.school_day_overrides AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid())))
  WITH CHECK (NOT public.is_demo_user((select auth.uid())));

-- Cíle: právě jeden z class_id / group_id / class_slot_id
CREATE TABLE public.school_day_override_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  override_id uuid NOT NULL REFERENCES public.school_day_overrides(id) ON DELETE CASCADE,
  class_id uuid REFERENCES public.classes(id) ON DELETE CASCADE,
  group_id uuid REFERENCES public.subject_groups(id) ON DELETE CASCADE,
  class_slot_id uuid REFERENCES public.class_schedule_slots(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sdot_exactly_one CHECK (num_nonnulls(class_id, group_id, class_slot_id) = 1)
);
CREATE UNIQUE INDEX sdot_class_uq ON public.school_day_override_targets (override_id, class_id) WHERE class_id IS NOT NULL;
CREATE UNIQUE INDEX sdot_group_uq ON public.school_day_override_targets (override_id, group_id) WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX sdot_slot_uq  ON public.school_day_override_targets (override_id, class_slot_id) WHERE class_slot_id IS NOT NULL;
CREATE INDEX sdot_class_idx ON public.school_day_override_targets (class_id) WHERE class_id IS NOT NULL;
CREATE INDEX sdot_group_idx ON public.school_day_override_targets (group_id) WHERE group_id IS NOT NULL;
CREATE INDEX sdot_slot_idx  ON public.school_day_override_targets (class_slot_id) WHERE class_slot_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_day_override_targets TO authenticated;
GRANT ALL ON public.school_day_override_targets TO service_role;
ALTER TABLE public.school_day_override_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY sdot_select ON public.school_day_override_targets FOR SELECT TO authenticated
  USING (override_id IN (SELECT id FROM public.school_day_overrides));
CREATE POLICY sdot_insert ON public.school_day_override_targets FOR INSERT TO authenticated
  WITH CHECK (override_id IN (SELECT id FROM public.school_day_overrides));
CREATE POLICY sdot_update ON public.school_day_override_targets FOR UPDATE TO authenticated
  USING (override_id IN (SELECT id FROM public.school_day_overrides))
  WITH CHECK (override_id IN (SELECT id FROM public.school_day_overrides));
CREATE POLICY sdot_delete ON public.school_day_override_targets FOR DELETE TO authenticated
  USING (override_id IN (SELECT id FROM public.school_day_overrides));
CREATE POLICY demo_guard_school_day_override_targets ON public.school_day_override_targets AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid())))
  WITH CHECK (NOT public.is_demo_user((select auth.uid())));

-- Škola cíle (třída přímo, skupina přes předmět, hodina přes třídu nebo skupinu)
CREATE OR REPLACE FUNCTION public.school_day_target_school(_class_id uuid, _group_id uuid, _slot_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN _class_id IS NOT NULL THEN (SELECT c.school_id FROM classes c WHERE c.id = _class_id)
    WHEN _group_id IS NOT NULL THEN (SELECT s.school_id FROM subject_groups g JOIN subjects s ON s.id = g.subject_id WHERE g.id = _group_id)
    ELSE (SELECT COALESCE(c.school_id, s.school_id)
            FROM class_schedule_slots sl
            LEFT JOIN classes c ON c.id = sl.class_id
            LEFT JOIN subject_groups g ON g.id = sl.group_id
            LEFT JOIN subjects s ON s.id = g.subject_id
           WHERE sl.id = _slot_id)
  END
$$;
REVOKE EXECUTE ON FUNCTION public.school_day_target_school(uuid, uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.school_day_target_school(uuid, uuid, uuid) TO authenticated, service_role;

-- Validace cíle: stejná škola, hodina jen u distance, cíle jen u scope 'classes'
CREATE OR REPLACE FUNCTION public.school_day_targets_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.school_day_overrides;
BEGIN
  SELECT * INTO o FROM school_day_overrides WHERE id = NEW.override_id;
  IF o.id IS NULL THEN RAISE EXCEPTION 'Událost neexistuje'; END IF;
  IF o.scope <> 'classes' THEN RAISE EXCEPTION 'Celoškolní událost nemá mít cíle'; END IF;
  IF NEW.class_slot_id IS NOT NULL AND o.kind <> 'distance' THEN
    RAISE EXCEPTION 'Jednotlivou hodinu lze zadat jen u distanční výuky';
  END IF;
  IF public.school_day_target_school(NEW.class_id, NEW.group_id, NEW.class_slot_id) IS DISTINCT FROM o.school_id THEN
    RAISE EXCEPTION 'Cíl nepatří do stejné školy';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER school_day_targets_validate
  BEFORE INSERT OR UPDATE ON public.school_day_override_targets
  FOR EACH ROW EXECUTE FUNCTION public.school_day_targets_validate();

-- scope 'classes' musí mít alespoň jeden cíl (kontrola na konci transakce)
CREATE OR REPLACE FUNCTION public.school_day_overrides_require_targets()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE oid uuid := CASE WHEN TG_TABLE_NAME = 'school_day_overrides' THEN NEW.id ELSE OLD.override_id END;
BEGIN
  IF EXISTS (SELECT 1 FROM school_day_overrides o WHERE o.id = oid AND o.scope = 'classes')
     AND NOT EXISTS (SELECT 1 FROM school_day_override_targets t WHERE t.override_id = oid) THEN
    RAISE EXCEPTION 'Událost pro třídy musí mít alespoň jeden cíl';
  END IF;
  IF TG_TABLE_NAME = 'school_day_overrides' AND NEW.scope = 'school'
     AND EXISTS (SELECT 1 FROM school_day_override_targets t WHERE t.override_id = NEW.id) THEN
    RAISE EXCEPTION 'Celoškolní událost nemá mít cíle';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER school_day_overrides_require_targets
  AFTER INSERT OR UPDATE ON public.school_day_overrides
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.school_day_overrides_require_targets();
CREATE CONSTRAINT TRIGGER school_day_targets_keep_one
  AFTER DELETE ON public.school_day_override_targets
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.school_day_overrides_require_targets();

-- updated_at
CREATE OR REPLACE FUNCTION public.school_day_overrides_touch()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER school_day_overrides_touch BEFORE UPDATE ON public.school_day_overrides
  FOR EACH ROW EXECUTE FUNCTION public.school_day_overrides_touch();

-- Čtení pro učitele / žáka / rodiče (bez zápisu, bez upozornění)
CREATE OR REPLACE FUNCTION public.my_school_days(p_from date, p_to date)
RETURNS TABLE (
  id uuid, school_id uuid, kind text, title text, note text,
  date_from date, date_to date, time_from time, time_to time,
  scope text, source text, targets jsonb
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Nepřihlášený uživatel'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 400 THEN
    RAISE EXCEPTION 'Neplatný rozsah dat (max. 400 dní)';
  END IF;
  RETURN QUERY
  WITH persons AS (                       -- já + moje schválené děti
    SELECT u AS pid
    UNION SELECT l.student_id FROM parent_student_links l WHERE l.parent_id = u
  ),
  my_classes AS (
    SELECT cm.class_id FROM class_members cm WHERE cm.user_id IN (SELECT pid FROM persons)
    UNION SELECT ct.class_id FROM class_teachers ct WHERE ct.user_id = u
    UNION SELECT sl.class_id FROM class_schedule_slots sl WHERE sl.created_by = u AND sl.class_id IS NOT NULL
  ),
  my_groups AS (
    SELECT gm.group_id FROM subject_group_members gm WHERE gm.student_id IN (SELECT pid FROM persons)
    UNION SELECT g.id FROM subject_groups g WHERE g.created_by = u
    UNION SELECT sl.group_id FROM class_schedule_slots sl WHERE sl.created_by = u AND sl.group_id IS NOT NULL
  ),
  my_slots AS (
    SELECT sl.id FROM class_schedule_slots sl
     WHERE sl.created_by = u
        OR sl.class_id IN (SELECT class_id FROM my_classes)
        OR sl.group_id IN (SELECT group_id FROM my_groups)
  ),
  my_schools AS (
    SELECT p.school_id FROM profiles p WHERE p.id IN (SELECT pid FROM persons) AND p.school_id IS NOT NULL
    UNION SELECT c.school_id FROM classes c WHERE c.id IN (SELECT class_id FROM my_classes) AND c.school_id IS NOT NULL
  )
  SELECT o.id, o.school_id, o.kind, o.title, o.note, o.date_from, o.date_to,
         o.time_from, o.time_to, o.scope, o.source,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('class_id', t.class_id, 'group_id', t.group_id, 'class_slot_id', t.class_slot_id))
                     FROM school_day_override_targets t
                    WHERE t.override_id = o.id
                      AND (t.class_id IN (SELECT class_id FROM my_classes)
                        OR t.group_id IN (SELECT group_id FROM my_groups)
                        OR t.class_slot_id IN (SELECT id FROM my_slots))), '[]'::jsonb)
    FROM school_day_overrides o
   WHERE o.date_from <= p_to AND o.date_to >= p_from
     AND o.school_id IN (SELECT school_id FROM my_schools)
     AND (o.scope = 'school'
          OR EXISTS (SELECT 1 FROM school_day_override_targets t
                      WHERE t.override_id = o.id
                        AND (t.class_id IN (SELECT class_id FROM my_classes)
                          OR t.group_id IN (SELECT group_id FROM my_groups)
                          OR t.class_slot_id IN (SELECT id FROM my_slots))))
   ORDER BY o.date_from, o.time_from NULLS FIRST;
END $$;
REVOKE EXECUTE ON FUNCTION public.my_school_days(date, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_school_days(date, date) TO authenticated, service_role;
```

## 2) Rollback

```sql
DROP FUNCTION IF EXISTS public.my_school_days(date, date);
DROP TABLE IF EXISTS public.school_day_override_targets;   -- triggery a politiky padají s tabulkou
DROP TABLE IF EXISTS public.school_day_overrides;
DROP FUNCTION IF EXISTS public.school_day_overrides_require_targets();
DROP FUNCTION IF EXISTS public.school_day_targets_validate();
DROP FUNCTION IF EXISTS public.school_day_target_school(uuid, uuid, uuid);
DROP FUNCTION IF EXISTS public.school_day_overrides_touch();
-- Pokud už tabulky obsahují data, nejprve je zazálohovat (export obou tabulek).
```

## 3) Co která část dělá
- `school_day_overrides`: jedna událost (volno, svátek, distanční výuka, třída mimo školu) pro jednu školu; kontroly hlídají rozsah dat, časy jen u distanční výuky a akce třídy a že akce třídy nemůže platit pro celou školu.
- `school_day_override_targets`: komu událost platí (třída, skupina nebo jedna hodina); trigger hlídá stejnou školu a že jednotlivá hodina jde jen u distanční výuky; odložený trigger hlídá, že událost „pro třídy“ má aspoň jeden cíl a celoškolní žádný.
- RLS: číst i zapisovat přímo smí jen admin školy své školy a systémový admin; demo účty mají zápis i čtení zablokované restriktivní politikou (`demo_guard_*`).
- `my_school_days`: učitel, žák i rodič dostanou jen události své školy a cíle, které se jich týkají, včetně poznámky; nic nezapisuje.

## 4) Rizika
- Výkon: RPC skládá třídy/skupiny/hodiny na každé volání; omezeno na 400 dní a indexy na cílech. U velkých škol změřit `EXPLAIN ANALYZE`.
- Demo izolace: demo uživatel tabulky přímo nevidí; přes RPC by ale viděl události své (demo) školy. Demo školy (`schools.is_demo`) zatím žádné události mít nebudou; pokud ano, je potřeba rozhodnout, zda RPC demo uživatelům vracet prázdno.
- Školy bez admina: nikdo kromě systémového admina nemůže události zadat; svátky by musel předvyplnit systémový admin.
- Skupiny, jejichž předmět nemá `school_id`, nejdou použít jako cíl (trigger je odmítne jako „jiná škola“).
- Učitel se školou jen přes vlastní hodiny: celoškolní události vidí jen pro školy svých tříd nebo svého profilu.
- Odložený trigger: aplikace musí vložit událost a její cíle v jedné transakci (RPC nebo jedno volání), jinak vložení „pro třídy“ selže.

## 5) Ověření po spuštění
- Struktura: existence tabulek, indexů, zapnuté RLS, GRANTy (`information_schema.role_table_grants`), politiky v `pg_policies`.
- CHECKy: pokus o `date_to < date_from`, čas u `holiday`, `class_away` se `scope='school'`, cíl se dvěma sloupci – vše musí selhat (v transakci s ROLLBACK).
- Triggery: cíl z cizí školy, hodina u `holiday`, `scope='classes'` bez cíle – musí selhat.
- RLS: jako admin školy A vložit a číst; jako učitel/žák/admin školy B přímé čtení vrací 0 řádků; demo účet nic nezapíše.
- RPC: žák třídy s akcí vidí celoškolní události i akci své třídy; žák jiné třídy akci nevidí; rodič vidí události dítěte; učitel vidí akci třídy, kterou učí; nepřihlášený dostane chybu.
- Vše testovací v transakci zakončené ROLLBACK, nic nezůstane.
