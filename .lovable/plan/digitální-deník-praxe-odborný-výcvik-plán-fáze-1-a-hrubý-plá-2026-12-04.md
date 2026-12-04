# Digitální deník (praxe / odborný výcvik) – plán fáze 1 a hrubý plán modulu

Nic se neimplementuje, databáze beze změny. Dokumenty „denik-praxe-*“ v projektu nejsou, plán vychází ze zadání a rozhodnutí Tyny.

## Rozhodnutí Tyny (závazná)
1. Obor třídy vybírá admin školy ze seznamu (Sládek, Kuchař-číšník, Jiný obor; žádný záznam = bez praxe); text `classes.field_of_study` se nepoužívá.
2. Tři vrstvy zapnutí: modul pro školu (Bezli admin, časovač) → praxe po třídách (admin školy nebo vedoucí OV, platnost od–do) → výjimka u žáka (zahrnout / vyřadit, od–do).
3. Vedoucí OV má přístup ke všem třídám svého oboru, i když v nich neučí.
4. Rodiče dlaždici nemají. Třídní vidí jen docházku, ne hodnocení zaměstnavatele (to vidí vedoucí OV a vedení). Známka zaměstnavatele je závazná. Hodiny se zapisují „od–do“. PDF export bez fotografií, za školu i za třídu.

## Co už existuje (ověřeno čtením)
- `is_admin()` (systémový admin), `is_school_admin_of(school, user)`, `is_school_leadership(school, user)` = admin školy nebo `school_leadership_delegates`; `is_demo_user(uuid)`.
- `class_teachers` (bez platnosti a historie – nepoužijeme pro třídního, zůstává beze změny), `class_members`, `profiles.school_id`, `classes.school_id`.
- `staff_permissions` patří internímu týmu Bezli – nepoužít. Přepínače škol (`schools.league_enabled` …) nemají časovač → nová obecná tabulka.
- Dlaždice učitele: `teacher-dashboard-order` + `TeacherDashboardTile`; školní dny: `src/lib/school-days.ts`.

## Fáze 1 detailně
- **Bezli admin – karta „Moduly“ u školy:** zapnout, od–do, stav aktivní / naplánováno / vypršelo. Vyhodnocuje se při čtení (žádný cron), vypnutí nic nemaže.
- **Admin školy – „Lidé a práva“ (`/skola`):** Vedení (stávající `SchoolLeadershipCard`), Obor a praxe u tříd (obor ze seznamu, období praxe od–do), Třídní učitelé (per třída), Vedoucí OV (per obor). Změna přiřazení = ukončení platnosti + nový řádek → historie; mazání se nenabízí.
- **Vedoucí OV:** smí zapínat a ukončovat období praxe pro třídy svého oboru a výjimky jejich žáků; obor třídy měnit nesmí.
- **Výjimka žáka:** „zahrnout“ (praxe i mimo období třídy) / „vyřadit“ (žák praxi nemá), od–do. Ve fázi 1 jen datový model a jednoduchý seznam; plné UI ve fázi 3.
- **Práva se sčítají:** vedení školy ∪ třídní (docházka svých tříd) ∪ vedoucí OV (vše ve třídách oboru). Klientské zrcadlo `src/lib/practice-permissions.ts` s testy, rozhoduje vždy server.
- **Dlaždice „Digitální deník“:** učitel s některým příznakem a s alespoň jednou aktivní třídou; žák, jen když je pro něj praxe dnes aktivní (dlaždice se ukáže, obsah deníku až fáze 4); rodič nikdy. Data z RPC `my_practice_access()`.

## SQL fáze 1 – konečný text ke schválení (NEPROVÁDĚT)
```sql
-- 1) Modul pro školu s časovačem (zapisuje jen Bezli admin)
CREATE TABLE public.school_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  module text NOT NULL CHECK (module IN ('practice_diary')),
  enabled boolean NOT NULL DEFAULT false,
  active_from timestamptz,
  active_to timestamptz,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, module),
  CONSTRAINT sm_range CHECK (active_to IS NULL OR active_from IS NULL OR active_to > active_from)
);
CREATE INDEX school_modules_updated_by_idx ON public.school_modules (updated_by);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.school_modules TO authenticated;
GRANT ALL ON public.school_modules TO service_role;
ALTER TABLE public.school_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY sm_select ON public.school_modules FOR SELECT TO authenticated
  USING ((select public.is_admin()) OR public.is_school_leadership(school_id, (select auth.uid())));
CREATE POLICY sm_insert ON public.school_modules FOR INSERT TO authenticated
  WITH CHECK ((select public.is_admin()) AND updated_by = (select auth.uid()));
CREATE POLICY sm_update ON public.school_modules FOR UPDATE TO authenticated
  USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()) AND updated_by = (select auth.uid()));
CREATE POLICY sm_delete ON public.school_modules FOR DELETE TO authenticated
  USING ((select public.is_admin()));
CREATE POLICY demo_guard_school_modules ON public.school_modules AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid())))
  WITH CHECK (NOT public.is_demo_user((select auth.uid())));

-- 2) Obor praxe třídy (bez řádku = bez praxe; existující třídy proto zůstanou bez praxe)
CREATE TABLE public.class_practice_fields (
  class_id uuid PRIMARY KEY REFERENCES public.classes(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  field_key text NOT NULL CHECK (field_key IN ('sladek','kuchar_cisnik','jiny')),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cpf_school_field_idx ON public.class_practice_fields (school_id, field_key);
CREATE INDEX cpf_updated_by_idx ON public.class_practice_fields (updated_by);

-- 3) Třídní a vedoucí OV s platností a historií
CREATE TABLE public.school_staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_kind text NOT NULL CHECK (role_kind IN ('class_teacher','practice_lead')),
  class_id uuid REFERENCES public.classes(id) ON DELETE CASCADE,
  field_key text CHECK (field_key IN ('sladek','kuchar_cisnik','jiny')),
  valid_from date NOT NULL DEFAULT current_date,
  valid_to date,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ssr_range CHECK (valid_to IS NULL OR valid_to >= valid_from),
  CONSTRAINT ssr_shape CHECK (
       (role_kind = 'class_teacher' AND class_id IS NOT NULL AND field_key IS NULL)
    OR (role_kind = 'practice_lead' AND field_key IS NOT NULL AND class_id IS NULL))
);
CREATE INDEX ssr_school_kind_idx ON public.school_staff_roles (school_id, role_kind);
CREATE INDEX ssr_user_idx ON public.school_staff_roles (user_id);
CREATE INDEX ssr_class_idx ON public.school_staff_roles (class_id) WHERE class_id IS NOT NULL;
CREATE INDEX ssr_granted_by_idx ON public.school_staff_roles (granted_by);
CREATE UNIQUE INDEX ssr_one_open_class_teacher ON public.school_staff_roles (class_id)
  WHERE role_kind = 'class_teacher' AND valid_to IS NULL;
CREATE UNIQUE INDEX ssr_one_open_lead_per_user ON public.school_staff_roles (school_id, field_key, user_id)
  WHERE role_kind = 'practice_lead' AND valid_to IS NULL;

-- 4) Období praxe třídy
CREATE TABLE public.class_practice_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  valid_from date NOT NULL,
  valid_to date,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cpp_range CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE INDEX cpp_class_range_idx ON public.class_practice_periods (class_id, valid_from, valid_to);
CREATE INDEX cpp_school_idx ON public.class_practice_periods (school_id);
CREATE INDEX cpp_created_by_idx ON public.class_practice_periods (created_by);

-- 5) Výjimka žáka
CREATE TABLE public.student_practice_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('include','exclude')),
  valid_from date NOT NULL,
  valid_to date,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT spo_range CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE INDEX spo_student_idx ON public.student_practice_overrides (student_id, valid_from, valid_to);
CREATE INDEX spo_class_idx ON public.student_practice_overrides (class_id);
CREATE INDEX spo_school_idx ON public.student_practice_overrides (school_id);
CREATE INDEX spo_created_by_idx ON public.student_practice_overrides (created_by);

-- 6) Pomocné funkce (SECURITY DEFINER, pevný search_path)
CREATE OR REPLACE FUNCTION public.school_module_active(_school_id uuid, _module text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM school_modules m
     WHERE m.school_id = _school_id AND m.module = _module AND m.enabled
       AND (m.active_from IS NULL OR now() >= m.active_from)
       AND (m.active_to IS NULL OR now() < m.active_to))
$$;

CREATE OR REPLACE FUNCTION public.practice_class_active(_class_id uuid, _day date DEFAULT current_date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM classes c
      JOIN class_practice_fields f ON f.class_id = c.id
      JOIN class_practice_periods p ON p.class_id = c.id
     WHERE c.id = _class_id AND c.school_id IS NOT NULL
       AND public.school_module_active(c.school_id, 'practice_diary')
       AND p.valid_from <= _day AND (p.valid_to IS NULL OR p.valid_to >= _day))
$$;

CREATE OR REPLACE FUNCTION public.practice_student_active(_student_id uuid, _class_id uuid, _day date DEFAULT current_date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH o AS (
    SELECT mode FROM student_practice_overrides
     WHERE student_id = _student_id AND class_id = _class_id
       AND valid_from <= _day AND (valid_to IS NULL OR valid_to >= _day)
  )
  SELECT EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = _class_id AND m.user_id = _student_id)
     AND NOT EXISTS (SELECT 1 FROM o WHERE mode = 'exclude')
     AND (public.practice_class_active(_class_id, _day)
          OR (EXISTS (SELECT 1 FROM o WHERE mode = 'include')
              AND EXISTS (SELECT 1 FROM classes c JOIN class_practice_fields f ON f.class_id = c.id
                           WHERE c.id = _class_id
                             AND public.school_module_active(c.school_id, 'practice_diary'))))
$$;

CREATE OR REPLACE FUNCTION public.is_practice_lead_for_class(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM class_practice_fields f
      JOIN school_staff_roles r ON r.school_id = f.school_id AND r.field_key = f.field_key
     WHERE f.class_id = _class_id AND r.user_id = _user_id AND r.role_kind = 'practice_lead'
       AND r.valid_from <= current_date AND (r.valid_to IS NULL OR r.valid_to >= current_date))
$$;

CREATE OR REPLACE FUNCTION public.is_class_homeroom_teacher(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM school_staff_roles r
     WHERE r.class_id = _class_id AND r.user_id = _user_id AND r.role_kind = 'class_teacher'
       AND r.valid_from <= current_date AND (r.valid_to IS NULL OR r.valid_to >= current_date))
$$;

-- Správa praxe třídy: Bezli admin, vedení školy, vedoucí OV oboru třídy
CREATE OR REPLACE FUNCTION public.practice_can_manage_class(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = 'admin')
      OR EXISTS (SELECT 1 FROM classes c WHERE c.id = _class_id
                  AND public.is_school_leadership(c.school_id, _user_id))
      OR public.is_practice_lead_for_class(_class_id, _user_id)
$$;

-- Docházka (bez hodnocení): navíc třídní
CREATE OR REPLACE FUNCTION public.practice_can_view_attendance(_class_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.practice_can_manage_class(_class_id, _user_id)
      OR public.is_class_homeroom_teacher(_class_id, _user_id)
$$;

DO $$ DECLARE f text; BEGIN
  FOREACH f IN ARRAY ARRAY[
    'school_module_active(uuid, text)', 'practice_class_active(uuid, date)',
    'practice_student_active(uuid, uuid, date)', 'is_practice_lead_for_class(uuid, uuid)',
    'is_class_homeroom_teacher(uuid, uuid)', 'practice_can_manage_class(uuid, uuid)',
    'practice_can_view_attendance(uuid, uuid)'] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM public, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', f);
  END LOOP;
END $$;

-- 7) Validační triggery
CREATE OR REPLACE FUNCTION public.class_practice_fields_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT c.school_id INTO NEW.school_id FROM classes c WHERE c.id = NEW.class_id;
  IF NEW.school_id IS NULL THEN RAISE EXCEPTION 'Třída nemá přiřazenou školu'; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER class_practice_fields_validate BEFORE INSERT OR UPDATE ON public.class_practice_fields
  FOR EACH ROW EXECUTE FUNCTION public.class_practice_fields_validate();

CREATE OR REPLACE FUNCTION public.school_staff_roles_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.school_id, NEW.user_id, NEW.role_kind, NEW.class_id, NEW.field_key, NEW.valid_from, NEW.granted_by, NEW.created_at)
       IS DISTINCT FROM
       (OLD.school_id, OLD.user_id, OLD.role_kind, OLD.class_id, OLD.field_key, OLD.valid_from, OLD.granted_by, OLD.created_at) THEN
      RAISE EXCEPTION 'U přiřazení lze měnit jen konec platnosti';
    END IF;
    IF OLD.valid_to IS NOT NULL AND NEW.valid_to IS DISTINCT FROM OLD.valid_to THEN
      RAISE EXCEPTION 'Ukončené přiřazení nelze měnit';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles p WHERE p.id = NEW.user_id AND p.school_id = NEW.school_id) THEN
    RAISE EXCEPTION 'Učitel nepatří do této školy';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = NEW.user_id AND r.role IN ('teacher','school_admin')) THEN
    RAISE EXCEPTION 'Přiřadit lze jen učitele';
  END IF;
  IF NEW.class_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM classes c WHERE c.id = NEW.class_id AND c.school_id = NEW.school_id) THEN
    RAISE EXCEPTION 'Třída nepatří do této školy';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER school_staff_roles_validate BEFORE INSERT OR UPDATE ON public.school_staff_roles
  FOR EACH ROW EXECUTE FUNCTION public.school_staff_roles_validate();

CREATE OR REPLACE FUNCTION public.practice_class_rows_validate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT c.school_id INTO NEW.school_id FROM classes c WHERE c.id = NEW.class_id;
  IF NEW.school_id IS NULL THEN RAISE EXCEPTION 'Třída nemá přiřazenou školu'; END IF;
  IF NOT EXISTS (SELECT 1 FROM class_practice_fields f WHERE f.class_id = NEW.class_id) THEN
    RAISE EXCEPTION 'Třída nemá zvolený obor praxe';
  END IF;
  IF TG_TABLE_NAME = 'student_practice_overrides'
     AND NOT EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = NEW.class_id AND m.user_id = NEW.student_id) THEN
    RAISE EXCEPTION 'Žák není členem třídy';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER class_practice_periods_validate BEFORE INSERT OR UPDATE ON public.class_practice_periods
  FOR EACH ROW EXECUTE FUNCTION public.practice_class_rows_validate();
CREATE TRIGGER student_practice_overrides_validate BEFORE INSERT OR UPDATE ON public.student_practice_overrides
  FOR EACH ROW EXECUTE FUNCTION public.practice_class_rows_validate();

-- 8) GRANT + RLS + demo
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_practice_fields TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.school_staff_roles TO authenticated;          -- bez DELETE: historie
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_practice_periods TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_practice_overrides TO authenticated;
GRANT ALL ON public.class_practice_fields, public.school_staff_roles,
             public.class_practice_periods, public.student_practice_overrides TO service_role;
ALTER TABLE public.class_practice_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_practice_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_practice_overrides ENABLE ROW LEVEL SECURITY;

-- obor: čte vedení/admin + vedoucí OV a třídní třídy; zapisuje jen admin školy a Bezli admin
CREATE POLICY cpf_select ON public.class_practice_fields FOR SELECT TO authenticated
  USING (public.practice_can_view_attendance(class_id, (select auth.uid())));
CREATE POLICY cpf_insert ON public.class_practice_fields FOR INSERT TO authenticated
  WITH CHECK (((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
              AND updated_by = (select auth.uid()));
CREATE POLICY cpf_update ON public.class_practice_fields FOR UPDATE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
  WITH CHECK (((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
              AND updated_by = (select auth.uid()));
CREATE POLICY cpf_delete ON public.class_practice_fields FOR DELETE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())));

-- přiřazení rolí: čte vlastní řádky, vedení a admin; zapisuje admin školy a Bezli admin
CREATE POLICY ssr_select ON public.school_staff_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_admin())
         OR public.is_school_leadership(school_id, (select auth.uid())));
CREATE POLICY ssr_insert ON public.school_staff_roles FOR INSERT TO authenticated
  WITH CHECK (((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
              AND granted_by = (select auth.uid()));
CREATE POLICY ssr_update ON public.school_staff_roles FOR UPDATE TO authenticated
  USING ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())))
  WITH CHECK ((select public.is_admin()) OR public.is_school_admin_of(school_id, (select auth.uid())));

-- období a výjimky: čte i třídní; zapisuje vedení, admin a vedoucí OV oboru
CREATE POLICY cpp_select ON public.class_practice_periods FOR SELECT TO authenticated
  USING (public.practice_can_view_attendance(class_id, (select auth.uid())));
CREATE POLICY cpp_insert ON public.class_practice_periods FOR INSERT TO authenticated
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())) AND created_by = (select auth.uid()));
CREATE POLICY cpp_update ON public.class_practice_periods FOR UPDATE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())))
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())));
CREATE POLICY cpp_delete ON public.class_practice_periods FOR DELETE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())));

CREATE POLICY spo_select ON public.student_practice_overrides FOR SELECT TO authenticated
  USING (student_id = (select auth.uid()) OR public.practice_can_view_attendance(class_id, (select auth.uid())));
CREATE POLICY spo_insert ON public.student_practice_overrides FOR INSERT TO authenticated
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())) AND created_by = (select auth.uid()));
CREATE POLICY spo_update ON public.student_practice_overrides FOR UPDATE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())))
  WITH CHECK (public.practice_can_manage_class(class_id, (select auth.uid())));
CREATE POLICY spo_delete ON public.student_practice_overrides FOR DELETE TO authenticated
  USING (public.practice_can_manage_class(class_id, (select auth.uid())));

CREATE POLICY demo_guard_class_practice_fields ON public.class_practice_fields AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));
CREATE POLICY demo_guard_school_staff_roles ON public.school_staff_roles AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));
CREATE POLICY demo_guard_class_practice_periods ON public.class_practice_periods AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));
CREATE POLICY demo_guard_student_practice_overrides ON public.student_practice_overrides AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT public.is_demo_user((select auth.uid()))) WITH CHECK (NOT public.is_demo_user((select auth.uid())));

-- 9) Přehled práv pro dlaždice (jen čtení, demo účty dostanou prázdno)
CREATE OR REPLACE FUNCTION public.my_practice_access()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid();
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Nepřihlášený uživatel'; END IF;
  IF public.is_demo_user(u) THEN
    RETURN jsonb_build_object('managed_class_ids','[]'::jsonb,'attendance_class_ids','[]'::jsonb,
      'lead_field_keys','[]'::jsonb,'leadership_school_ids','[]'::jsonb,'student_class_ids','[]'::jsonb);
  END IF;
  RETURN jsonb_build_object(
    'leadership_school_ids', COALESCE((SELECT jsonb_agg(DISTINCT s.id) FROM schools s
        WHERE public.is_school_leadership(s.id, u) AND public.school_module_active(s.id,'practice_diary')), '[]'::jsonb),
    'lead_field_keys', COALESCE((SELECT jsonb_agg(DISTINCT jsonb_build_object('school_id', r.school_id, 'field_key', r.field_key))
        FROM school_staff_roles r WHERE r.user_id = u AND r.role_kind = 'practice_lead'
         AND r.valid_from <= current_date AND (r.valid_to IS NULL OR r.valid_to >= current_date)), '[]'::jsonb),
    'managed_class_ids', COALESCE((SELECT jsonb_agg(f.class_id) FROM class_practice_fields f
        WHERE public.practice_can_manage_class(f.class_id, u)
          AND public.school_module_active(f.school_id,'practice_diary')), '[]'::jsonb),
    'attendance_class_ids', COALESCE((SELECT jsonb_agg(f.class_id) FROM class_practice_fields f
        WHERE public.practice_can_view_attendance(f.class_id, u)
          AND public.school_module_active(f.school_id,'practice_diary')), '[]'::jsonb),
    'student_class_ids', COALESCE((SELECT jsonb_agg(m.class_id) FROM class_members m
        WHERE m.user_id = u AND public.practice_student_active(u, m.class_id, current_date)), '[]'::jsonb)
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.my_practice_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_practice_access() TO authenticated, service_role;
```

### Rollback
Migrace 0105 doplnila jen neměnnost `id` v `school_staff_roles_validate`; úplný rollback níže odstraňuje i tuto funkci. Při samostatném návratu 0105 použít předchozí tělo z 0103 (odstranit pouze `NEW.id` a `OLD.id` z porovnání); tím se znovu povolí změna identifikátoru.
```sql
DROP FUNCTION IF EXISTS public.my_practice_access();
DROP TABLE IF EXISTS public.student_practice_overrides;
DROP TABLE IF EXISTS public.class_practice_periods;
DROP TABLE IF EXISTS public.school_staff_roles;
DROP TABLE IF EXISTS public.class_practice_fields;
DROP TABLE IF EXISTS public.school_modules;
DROP FUNCTION IF EXISTS public.student_practice_overrides_validate();
DROP FUNCTION IF EXISTS public.practice_class_rows_validate();
DROP FUNCTION IF EXISTS public.school_staff_roles_validate();
DROP FUNCTION IF EXISTS public.class_practice_fields_validate();
DROP FUNCTION IF EXISTS public.practice_can_view_attendance(uuid, uuid);
DROP FUNCTION IF EXISTS public.practice_can_manage_class(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_class_homeroom_teacher(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_practice_lead_for_class(uuid, uuid);
DROP FUNCTION IF EXISTS public.practice_student_active(uuid, uuid, date);
DROP FUNCTION IF EXISTS public.practice_class_active(uuid, date);
DROP FUNCTION IF EXISTS public.school_module_active(uuid, text);
-- Při existujících datech nejprve exportovat všech pět tabulek.
```

### Proč samostatná tabulka oboru místo sloupce `classes.practice_field_key`
Obor zapisuje jen admin školy, kdežto `classes` upravují i učitelé – sloupec by zdědil jejich právo zápisu. Existující třídy proto nic neztratí: bez řádku = „bez praxe“, admin školy obor vybere ve „Lidé a práva“.

### Rizika
- Výkon: funkce práv se volají po řádcích; u stovek tříd v pořádku, ve fázi 4 (mnoho záznamů deníku) bude potřeba politiky přepsat na „class_id IN (…)“ podle `my_practice_access`.
- Demo: zápis i čtení blokuje `demo_guard_*`, RPC vrací demo účtům prázdno; demo deník tedy nebude (lze doplnit později).
- Škola bez admina: obor a třídní může nastavit jen Bezli admin.
- „Jiný obor“: přidání dalšího oboru do seznamu znamená malou migraci (rozšíření CHECK).
- Učitel přesunutý do jiné školy: trigger kontroluje školu jen při vzniku přiřazení; staré řádky je třeba ukončit ručně.

### Ověření po spuštění
Struktura a GRANTy (`pg_policies`, `role_table_grants`); v transakci s ROLLBACK: neplatné rozsahy a tvary selžou; učitel z jiné školy nejde přiřadit; změna čehokoli kromě `valid_to` selže; vedoucí OV „sladek“ zapne období jen třídě oboru Sládek; třídní období nezapíše, ale přečte; žák s „exclude“ nemá aktivní praxi, s „include“ ji má i mimo období; po `active_to` modulu `my_practice_access` vrací prázdné třídy; demo účet nic nezapíše.

## Fáze 2–6 (s dopady rozhodnutí)
- **F2 Zaměstnavatelé:** firma → provozovna → účet provozovny, interní poznámka o odpovědné osobě s historií; spravuje vedoucí OV a vedení. Riziko: externí účty, GDPR. Závisí na F1.
- **F3 Rozsah praxe a turnusy:** předvolba u třídy/žáka (dny v týdnu, rozsah, sudé/liché ISO týdny, blok) nad obdobími z F1, plné UI výjimek žáka, napojení na školní dny (vyžaduje schválení migrace z přílohy).
- **F4 Deník žáka:** záznam dne s časem **od–do** (hodiny se dopočítají, kontrola překryvů), fotky a přílohy v soukromém úložišti, odeslání týdne, potvrzení provozovnou. Třídní čte jen docházku (data, časy, stav), přes samostatné RPC bez hodnocení.
- **F5 Hodnocení a připomínky:** týdenní slovní hodnocení + známka povinně, fotka volitelně; **známka zaměstnavatele je závazná** (škola ji nepřepisuje, jen může doplnit vlastní poznámku). Hodnocení v oddělené tabulce, kterou čte jen vedoucí OV, vedení a žák – ne třídní. Rodiče nic.
- **F6 Přehledy a export:** přehledy pro vedoucí OV/vedení, docházka pro třídní; **PDF bez fotografií** za třídu i za celou školu (dávkově, přes existující frontu exportů). Riziko: velikost PDF za školu.

## Odhad kreditů (přepočítaný)
F1 25–40 (víc tabulek a vrstvy zapnutí) · F2 25–40 · F3 25–40 · F4 35–55 (od–do, oddělená docházka) · F5 25–35 · F6 20–35 (export za školu) → celkem cca 155–245.

## Ke schválení Tynou
1. Konečný text SQL fáze 1 výše (pět tabulek, funkce, triggery, RLS, demo blokace, rollback).
2. Seznam oborů `sladek`, `kuchar_cisnik`, `jiny` (další jen migrací).
3. Že demo účty Digitální deník neuvidí.
4. Samostatně, beze změny: návrh SQL školních dnů volna v příloze.

---

# Příloha: návrh SQL školních dnů volna (připraveno 3. 12., čeká na schválení Tyny)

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
